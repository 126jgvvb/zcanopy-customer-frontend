"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useParams, useSearchParams } from "next/navigation";
import { webApi, getSessionId, getAuthToken, getCustomerName, ensureAnonymousSession, ApiError } from "@/lib/api";
import { SUPPORT_EMAIL } from "@/lib/navigation";
import { toCdnUrl } from "@/lib/mediaUrl";
import { AnalyticsEvents } from "@/lib/analytics";
import {
  MapPin,
  MapPinOff,
  Calendar,
  Video,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  MessageSquare,
  Share2,
  Star,
  X,
  ZoomIn,
  ZoomOut,
  Minimize2,
  Images,
  Check,
} from "lucide-react";
import Link from "next/link";
import AuthPromptModal from "@/components/AuthPromptModal";
import BookingResumeToast from "@/components/BookingResumeToast";
import TrackClick from "@/components/TrackClick";
import AspectRatioVideo from "@/components/AspectRatioVideo";
import ZLoadingIndicator from "@/components/ZLoadingIndicator";
import { useBookingRedirect } from "@/hooks/useBookingRedirect";
import { useBookedPropertyIds, invalidateBookedPropertyIds } from "@/hooks/useBookedPropertyIds";

function formatUGX(n: number) {
  try {
    return new Intl.NumberFormat("en-UG", { style: "currency", currency: "UGX", maximumFractionDigits: 0 }).format(n);
  } catch {
    return `UGX ${n.toLocaleString()}`;
  }
}

const PLACEHOLDER = "https://via.placeholder.com/800x600?text=No+Image";

function BookingRefundNotice({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="mb-1 text-[10px] leading-snug text-gray-500">
        Default timer returns your fee to your mobile money automatically. No need to contact us.{" "}
        <Link href="/refund-policy" className="font-semibold text-[var(--zcanopy-primary)] hover:underline">
          Details
        </Link>
      </p>
    );
  }

  return (
    <p className="mt-2 text-xs leading-relaxed text-gray-500">
      Your fee is protected by a default countdown timer. If you do not approve the release, the system
      automatically returns the full amount to the mobile money number you paid from — no need to
      contact ZCanopy. Do not approve if the receiver commits fraud or the property is not as shown.{" "}
      <Link href="/refund-policy" className="font-semibold text-[var(--zcanopy-primary)] hover:underline">
        Read the Refund Policy
      </Link>
    </p>
  );
}

interface Property {
  id: string;
  title: string;
  description: string;
  propertyType: string;
  location: string;
  isAvailable: boolean;
  createdAt: string;
  imageUrl?: string[];
  videoUrl?: string[];
  brokerBrandName?: string;
  brokerCode?: string;
  brokerPhone?: string;
  price?: number;
  postgisSpatialField?: string | null;
  brokersUniqueCode?: string;
  bookingState?: { isBooked: boolean; bookingCount: number };
  photoCount?: number;
  videoCount?: number;
  brokerBookingFee?: number;
  brokerName?: string;
  amount?: number;
  canBook?: boolean;
  subCounty?: string;
  district?: string;
}

interface BookingForm {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
}

interface Comment {
  id: string;
  customerName: string;
  comment: string;
  rating: number;
  createdAt: string;
}

const emptyForm: BookingForm = {
  customerName: "",
  customerPhone: "",
  customerEmail: "",
};

const emptyCommentForm = {
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  comment: "",
  rating: 0,
};

function MobilePhotoCarousel({
  images,
  title,
  onOpen,
}: {
  images: string[];
  title: string;
  onOpen: (index: number) => void;
}) {
  if (!images.length) return null;
  const hero = images[0];

  return (
    <div className="relative -mx-3 rounded-none sm:mx-0 sm:rounded-3xl lg:hidden">
      <div className="snap-x snap-mandatory overflow-x-auto overflow-y-hidden flex gap-0 pb-2" style={{ scrollbarWidth: 'none' }}>
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => onOpen(i)}
            className="flex-none w-full sm:w-[calc(100%/1)] md:w-[calc(100%/2)] lg:w-[calc(100%/4)] snap-center px-0 sm:px-2"
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-gray-100 sm:rounded-2xl">
              <Image
                src={src}
                alt={`${title} ${i + 1}`}
                fill
                sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 25vw"
                className="object-cover transition duration-500 hover:scale-[1.03]"
                priority={i === 0}
              />
            </div>
          </button>
        ))}
      </div>

      {/* Navigation arrows for mobile */}
      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => onOpen(0)}
            className="absolute left-2 top-1/2 -translate-y-1/2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--zcanopy-surface)]/90 text-[var(--zcanopy-card-brown)] shadow-[var(--shadow-soft)] backdrop-blur-sm border border-[var(--zcanopy-border)] transition hover:bg-[var(--zcanopy-surface)] hover:shadow-[var(--shadow-lift)]"
            aria-label="Previous photo"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={() => onOpen(images.length - 1)}
            className="absolute right-2 top-1/2 -translate-y-1/2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--zcanopy-surface)]/90 text-[var(--zcanopy-card-brown)] shadow-[var(--shadow-soft)] backdrop-blur-sm border border-[var(--zcanopy-border)] transition hover:bg-[var(--zcanopy-surface)] hover:shadow-[var(--shadow-lift)]"
            aria-label="Next photo"
          >
            <ChevronRight size={20} />
          </button>
        </>
      )}

      {images.length > 1 && (
        <div className="absolute bottom-3 right-3 z-10">
          <button
            type="button"
            onClick={() => onOpen(0)}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm"
          >
            <Images size={13} />
            {images.length} photos
          </button>
        </div>
      )}
    </div>
  );
}

function DesktopPhotoCollage({
  images,
  title,
  onOpen,
}: {
  images: string[];
  title: string;
  onOpen: (index: number) => void;
}) {
  if (!images.length) return null;

  // Map distinct photos from the listing's image array into each slot
  // falling back gracefully only when fewer images exist
  const getImage = (index: number) => images[index] || images[images.length - 1] || PLACEHOLDER;

  const hero = getImage(0);
  const topRight = getImage(1);
  const bottomLeft = getImage(2);
  const bottomRight = getImage(3);

  return (
    <div className="w-full hidden lg:grid lg:grid-cols-12 lg:gap-3 h-[380px] lg:h-[460px] rounded-3xl overflow-hidden">
      {/* Left Main Photo - ~50% width (6/12 columns), full height - spans 2 rows */}
      <div className="relative lg:col-span-6 lg:row-span-2 overflow-hidden rounded-2xl bg-gray-100">
        <button
          type="button"
          onClick={() => onOpen(0)}
          className="absolute inset-0"
          aria-label={`${title} - main photo`}
        >
          <Image
            src={hero}
            alt={title}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover h-full w-full transition duration-500 hover:scale-[1.02]"
            priority
          />
        </button>

        {/* Expand icon - top-right */}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onOpen(0); }}
          className="absolute top-4 right-4 inline-flex items-center justify-center h-10 w-10 rounded-full bg-white/95 text-[var(--zcanopy-card-brown)] shadow-[var(--shadow-soft)] backdrop-blur-sm transition hover:bg-white hover:shadow-[var(--shadow-lift)] z-10"
          aria-label="Expand gallery"
        >
          <Minimize2 size={20} />
        </button>

        {/* Photo counter - bottom-right */}
        {images.length > 1 && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onOpen(0); }}
            className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm z-10"
          >
            <Images size={13} />
            {images.length} photos
          </button>
        )}
      </div>

      {/* Right Side - Top: Single wide image (~50% width, top half) - Row 1 */}
      <div className="relative lg:col-span-6 lg:row-start-1 overflow-hidden rounded-2xl bg-gray-100">
        <button
          type="button"
          onClick={() => onOpen(images.length > 1 ? 1 : 0)}
          className="absolute inset-0"
          aria-label={`${title} - photo 2`}
        >
          <Image
            src={topRight}
            alt={`${title} 2`}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover h-full w-full transition duration-500 hover:scale-[1.02]"
          />
        </button>
      </div>

      {/* Right Side - Bottom: Two images side by side (~25% each) - Row 2 */}
      <div className="relative lg:col-span-6 lg:row-start-2 grid grid-cols-2 gap-2.5 overflow-hidden rounded-2xl bg-gray-100">
        {/* Bottom Left */}
        <button
          type="button"
          onClick={() => onOpen(images.length > 2 ? 2 : 0)}
          className="overflow-hidden"
          aria-label={`${title} - photo 3`}
        >
          <div className="aspect-square overflow-hidden bg-gray-100 relative h-full w-full">
            <Image
              src={bottomLeft}
              alt={`${title} 3`}
              fill
              sizes="(min-width: 1024px) 25vw, 100vw"
              className="object-cover h-full w-full transition duration-500 hover:scale-[1.02]"
            />
          </div>
        </button>

        {/* Bottom Right */}
        <button
          type="button"
          onClick={() => onOpen(images.length > 3 ? 3 : 0)}
          className="overflow-hidden"
          aria-label={`${title} - photo 4`}
        >
          <div className="aspect-square overflow-hidden bg-gray-100 relative h-full w-full">
            <Image
              src={bottomRight}
              alt={`${title} 4`}
              fill
              sizes="(min-width: 1024px) 25vw, 100vw"
              className="object-cover h-full w-full transition duration-500 hover:scale-[1.02]"
            />
          </div>
        </button>
      </div>
    </div>
  );
}

function PhotoMosaic({
  images,
  title,
  onOpen,
}: {
  images: string[];
  title: string;
  onOpen: (index: number) => void;
}) {
  // Mobile: use the swipeable carousel
  // Desktop: use the new collage layout
  return (
    <>
      <MobilePhotoCarousel images={images} title={title} onOpen={onOpen} />
      <DesktopPhotoCollage images={images} title={title} onOpen={onOpen} />
    </>
  );
}

function StarRating({
  value,
  onChange,
  average,
}: {
  value: number;
  onChange: (value: number) => void;
  average?: number;
}) {
  const [hover, setHover] = useState(0);

  return (
    <div className="flex items-center gap-2">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          onMouseEnter={() => setHover(star)}
          onMouseLeave={() => setHover(0)}
          className="transition-transform duration-200 hover:scale-110"
          aria-label={`${star} star${star === 1 ? "" : "s"}`}
        >
          <Star
            size={22}
            fill={star <= (hover || value) ? "#d1a054" : "none"}
            color={star <= (hover || value) ? "#d1a054" : "#9ca3af"}
          />
        </button>
      ))}
      {typeof average === "number" && average > 0 && (
        <span className="ml-1 text-sm text-gray-600">{average.toFixed(1)} / 5</span>
      )}
    </div>
  );
}

export default function PropertyDetailClient({
  initialProperty = null,
}: {
  initialProperty?: Property | null;
}) {
  const params = useParams();
  const id = params.id as string;
  const searchParams = useSearchParams();
  const brokerCode = searchParams.get("brokerCode") || undefined;
  const [property, setProperty] = useState<Property | null>(initialProperty);
  const [loading, setLoading] = useState(!initialProperty);
  const [error, setError] = useState("");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [galleryScale, setGalleryScale] = useState(1);
  const [galleryTranslate, setGalleryTranslate] = useState({ x: 0, y: 0 });
  const [galleryDragging, setGalleryDragging] = useState(false);
  const [galleryDragStart, setGalleryDragStart] = useState({ x: 0, y: 0 });
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [form, setForm] = useState<BookingForm>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState("");
  const [bookedProperty, setBookedProperty] = useState<Property | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string>("");
  const [favorited, setFavorited] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [showResumeToast, setShowResumeToast] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [commentForm, setCommentForm] = useState(emptyCommentForm);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [videoIndex, setVideoIndex] = useState(0);
  const { ids: bookedPropertyIds } = useBookedPropertyIds();
  const canViewMap = bookedPropertyIds.has(id);
  const [related, setRelated] = useState<Property[]>([]);
  const [shareCopied, setShareCopied] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);

  useEffect(() => {
    if (!property) return;
    let cancelled = false;
    const loadRelated = async () => {
      const currentId = String(property.id);
      const dedupe = new Set<string>([currentId]);
      const out: Property[] = [];
      const sameType = (p: Property) =>
        property.propertyType && String(p.propertyType).toLowerCase() === String(property.propertyType).toLowerCase();

      try {
        const matching = (await webApi.customer.explorer({
          page: 1,
          limit: 50,
          propertyType: property.propertyType || undefined,
        })) as { properties?: Property[] };
        for (const p of matching?.properties || []) {
          if (!p || !sameType(p)) continue;
          const key = String(p.id);
          if (dedupe.has(key)) continue;
          dedupe.add(key);
          out.push(p);
        }
      } catch {
        /* ignore */
      }

      if (!cancelled) setRelated(out.slice(0, 8));
    };
    loadRelated();
    return () => {
      cancelled = true;
    };
  }, [property?.id, property?.propertyType]);

  useEffect(() => {
    if (!property?.id) return;
    let cancelled = false;
    webApi
      .getPropertyComments(property.id)
      .then((data) => {
        if (cancelled) return;
        setComments((data as { comments?: Comment[] })?.comments || []);
        setAverageRating((data as { averageRating?: number })?.averageRating || 0);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      cancelled = true;
    };
  }, [property?.id]);

  useEffect(() => {
    let cancelled = false;
    async function loadFavorite() {
      const token = getSessionId();
      if (!token) return;
      try {
        const res = await webApi.getCustomerFavorites(token);
        const favList = (res as { favorites?: { propertyId: string }[] })?.favorites || [];
        if (!cancelled) setFavorited(favList.some((f) => f.propertyId === id));
      } catch {
        /* ignore */
      }
    }
    loadFavorite();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const { goToBookings } = useBookingRedirect();

  useEffect(() => {
    if (initialProperty && !brokerCode) return;

    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await webApi.propertyDetails(id, brokerCode);
        const prop = (data as { property?: Property })?.property || (data as Property) || null;
        if (!prop) {
          setError("Property not found");
          return;
        }
        setProperty(prop);
      } catch {
        setError("Failed to load property details");
      } finally {
        setLoading(false);
      }
    };
    if (id) load();
  }, [id, brokerCode, initialProperty]);

  const isAuthenticated = () => !!getAuthToken();

  useEffect(() => {
    if (searchParams.get("resumeBooking") !== "1") return;

    const url = new URL(window.location.href);
    url.searchParams.delete("resumeBooking");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);

    if (getAuthToken()) setShowResumeToast(true);
  }, [searchParams]);

  const bookingAuthRedirect = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("resumeBooking");
    if (url.searchParams.get("book") !== "1") {
      url.searchParams.set("resumeBooking", "1");
    }
    return `${url.pathname}${url.search}${url.hash}`;
  };

  const toggleFavorite = async () => {
    if (!isAuthenticated()) {
      setShowAuthPrompt(true);
      return;
    }

    try {
      let token = getSessionId();
      if (!token) {
        const newSession = await ensureAnonymousSession();
        token = newSession || null;
      }
      if (!token) {
        window.alert("Unable to start a customer session right now. Please refresh and try again.");
        return;
      }
      const res = await webApi.toggleFavorite(token, {
        propertyId: id,
        propertyTitle: property?.title || "",
        propertyLocation: property?.location || "",
        imageUrl: property?.imageUrl?.[0] || "",
        price: property?.price || 0,
      });
      setFavorited(Boolean((res as { favorited?: boolean }).favorited));
    } catch {
      // ignore
    }
  };

  const shareListing = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: property?.title || "ZCanopy listing", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // user cancelled share
    }
  };

  const openGallery = (index: number) => {
    setGalleryIndex(index);
    setGalleryOpen(true);
    setGalleryScale(1);
    setGalleryTranslate({ x: 0, y: 0 });
  };

  const closeGallery = () => {
    setGalleryOpen(false);
    setGalleryIndex(0);
    setGalleryScale(1);
    setGalleryTranslate({ x: 0, y: 0 });
  };

  const images = (property?.imageUrl || []).map((url) => toCdnUrl(url) ?? url);
  const videos = (property?.videoUrl || []).map((url) => toCdnUrl(url) ?? url);

  const nextImage = useCallback(() => {
    if (!images.length) return;
    setGalleryIndex((prev) => (prev + 1) % images.length);
    setGalleryScale(1);
    setGalleryTranslate({ x: 0, y: 0 });
  }, [images.length]);

  const prevImage = useCallback(() => {
    if (!images.length) return;
    setGalleryIndex((prev) => (prev - 1 + images.length) % images.length);
    setGalleryScale(1);
    setGalleryTranslate({ x: 0, y: 0 });
  }, [images.length]);

  const zoomIn = () => setGalleryScale((prev) => Math.min(prev * 1.2, 5));
  const zoomOut = () => setGalleryScale((prev) => Math.max(prev / 1.2, 0.5));
  const resetZoom = () => {
    setGalleryScale(1);
    setGalleryTranslate({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (galleryScale <= 1) return;
    setGalleryDragging(true);
    setGalleryDragStart({ x: e.clientX - galleryTranslate.x, y: e.clientY - galleryTranslate.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!galleryDragging || galleryScale <= 1) return;
    setGalleryTranslate({
      x: e.clientX - galleryDragStart.x,
      y: e.clientY - galleryDragStart.y,
    });
  };

  const handleMouseUp = () => setGalleryDragging(false);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      if (e.deltaY < 0) zoomIn();
      else zoomOut();
    }
  };

  useEffect(() => {
    if (!galleryOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeGallery();
      else if (e.key === "ArrowLeft") prevImage();
      else if (e.key === "ArrowRight") nextImage();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [galleryOpen, nextImage, prevImage]);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;
    const sessionId = getSessionId();
    if (!sessionId) {
      window.alert("Please continue as a customer to comment.");
      return;
    }
    setSubmittingComment(true);
    try {
      const res = await webApi.addComment(sessionId, {
        propertyId: property.id,
        customerName: commentForm.customerName,
        customerPhone: commentForm.customerPhone,
        customerEmail: commentForm.customerEmail,
        comment: commentForm.comment,
        rating: commentForm.rating,
      });
      if ((res as { success?: boolean }).success) {
        setCommentForm(emptyCommentForm);
        const commentsData = await webApi.getPropertyComments(property.id);
        setComments((commentsData as { comments?: Comment[] })?.comments || []);
        setAverageRating((commentsData as { averageRating?: number })?.averageRating || 0);
      }
    } catch {
      // ignore
    } finally {
      setSubmittingComment(false);
    }
  };

  const openBooking = () => {
    if (!property) return;

    setSelectedProperty(property);
    setBookedProperty(null);
    setSubmitError("");
    setSuccess("");
    setPaymentStatus("");

    if (!isAuthenticated()) {
      setForm(emptyForm);
      setNeedsAuth(true);
      return;
    }

    if (typeof window !== "undefined") {
      const storedName = getCustomerName() || "";
      const storedEmail = localStorage.getItem("zcanopy_customer_email") || "";
      const storedPhone = localStorage.getItem("zcanopy_customer_phone") || "";
      setForm({
        customerName: storedName,
        customerEmail: storedEmail,
        customerPhone: storedPhone,
      });
    }
    setNeedsAuth(false);
  };

  const closeBooking = () => {
    setSelectedProperty(null);
    setNeedsAuth(false);
    setBookedProperty(null);
    setForm(emptyForm);
    setSubmitError("");
    setSuccess("");
    setPaymentStatus("");
  };

  const bookingAutoOpenedRef = useRef(false);
  useEffect(() => {
    if (bookingAutoOpenedRef.current) return;
    if (loading || !property) return;
    if (searchParams.get("book") !== "1") return;
    bookingAutoOpenedRef.current = true;
    openBooking();
  }, [loading, property, searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty) return;

    setSubmitting(true);
    setSubmitError("");
    setSuccess("");
    setPaymentStatus("");

    const token = getAuthToken();
    if (!token) {
      setSubmitting(false);
      setNeedsAuth(true);
      setSubmitError("Please sign in to complete your booking.");
      return;
    }

    try {
      setPaymentStatus("Initiating payment...");

      const result = await webApi.createBooking(
        token,
        {
          propertyId: selectedProperty.id,
          customerName: form.customerName,
          customerPhone: form.customerPhone,
          customerEmail: form.customerEmail,
          date: new Date().toISOString(),
          amount: selectedProperty.brokerBookingFee || 0,
          reason: "property_access",
          status: "pending",
        },
        { skipAuthRedirect: true },
      );

      const paymentResult = result as {
        success?: boolean;
        message?: string;
        bookingId?: string;
        bookingCode?: string;
        brokerPhone?: string;
      };

      if (paymentResult.success) {
        setPaymentStatus("Payment completed successfully!");
        setSuccess("Booking confirmed! Check your email and SMS for the invoice code.");
        setForm(emptyForm);
        setBookedProperty({ ...selectedProperty, brokerPhone: paymentResult.brokerPhone });
        invalidateBookedPropertyIds();
      } else {
        setPaymentStatus("");
        setSubmitError(paymentResult.message || "Payment failed. Please try again.");
      }
    } catch (err) {
      setPaymentStatus("");
      if (err instanceof ApiError && err.status === 401) {
        setNeedsAuth(true);
        setSubmitError("Your session has expired. Please sign in again to complete your booking.");
      } else {
        setSubmitError("Failed to process payment. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24">
        <ZLoadingIndicator size={56} label="Loading listing" />
        <p className="text-sm text-gray-500">Loading property details…</p>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-16">
        <Link href="/properties" className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-[var(--zcanopy-primary)]">
          <ArrowLeft size={16} />
          Back to properties
        </Link>
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error || "Property not found"}
        </div>
      </div>
    );
  }

  const spatial = property.postgisSpatialField
    ? (() => {
        try {
          return JSON.parse(property.postgisSpatialField);
        } catch {
          return null;
        }
      })()
    : null;
  const lat = spatial?.lat;
  const lng = spatial?.lng;
  const authRedirect = typeof window !== "undefined" ? encodeURIComponent(bookingAuthRedirect()) : "";
  const listedOn = new Date(property.createdAt).toLocaleDateString("en-UG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="mx-auto max-w-7xl px-3 pb-24 pt-6 sm:px-6 sm:pb-20 sm:pt-8 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/properties"
          className="inline-flex items-center gap-2 text-sm text-gray-600 transition hover:text-[var(--zcanopy-primary)] lg:hidden"
        >
          <ArrowLeft size={16} />
          Back
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={shareListing}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--zcanopy-surface)] px-3.5 py-1.5 text-sm font-medium text-[var(--zcanopy-card-brown)] transition hover:border-[var(--zcanopy-primary)] hidden sm:inline-flex"
          >
            {shareCopied ? <Check size={15} /> : <Share2 size={15} />}
            {shareCopied ? "Copied" : "Share"}
          </button>
          <button
            type="button"
            onClick={toggleFavorite}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--zcanopy-surface)] px-3.5 py-1.5 text-sm font-medium text-[var(--zcanopy-card-brown)] transition hover:border-[var(--zcanopy-primary)]"
          >
            <Heart size={15} fill={favorited ? "#ef4444" : "none"} color={favorited ? "#ef4444" : "currentColor"} />
            {favorited ? "Saved" : "Save"}
          </button>
        </div>
      </div>

      <header className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--zcanopy-primary)]">
          {property.propertyType}
        </p>
        <h1 className="mt-1 font-display text-3xl sm:text-5xl">{property.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={15} className="shrink-0 text-[var(--zcanopy-primary)]" />
            {property.location}
            {property.district ? ` · ${property.district}` : ""}
          </span>
          {averageRating > 0 && (
            <span className="inline-flex items-center gap-1">
              <Star size={14} fill="#d1a054" color="#d1a054" />
              {averageRating.toFixed(1)} · {comments.length} review{comments.length === 1 ? "" : "s"}
            </span>
          )}
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              property.isAvailable ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
            }`}
          >
            {property.isAvailable ? "Available" : "Booked"}
          </span>
        </div>
      </header>

      <div className="w-full">
        <PhotoMosaic images={images} title={property.title} onOpen={openGallery} />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="space-y-6">
          <section className="rounded-[1.25rem] border border-black/10 bg-[var(--zcanopy-surface)] p-4 shadow-sm md:p-6">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-black/10 bg-[var(--zcanopy-background)] px-3 py-1.5 text-xs font-medium text-[var(--zcanopy-card-brown)]">
                {property.propertyType}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[var(--zcanopy-background)] px-3 py-1.5 text-xs font-medium text-[var(--zcanopy-card-brown)]">
                <Calendar size={12} />
                Listed {listedOn}
              </span>
              {images.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[var(--zcanopy-background)] px-3 py-1.5 text-xs font-medium text-[var(--zcanopy-card-brown)]">
                  <Images size={12} />
                  {images.length} photo{images.length === 1 ? "" : "s"}
                </span>
              )}
              {videos.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[var(--zcanopy-background)] px-3 py-1.5 text-xs font-medium text-[var(--zcanopy-card-brown)]">
                  <Video size={12} />
                  {videos.length} video{videos.length === 1 ? "" : "s"}
                </span>
              )}
            </div>
            <p className="mt-5 whitespace-pre-wrap text-[15px] leading-relaxed text-gray-700">{property.description}</p>
            {(property.brokerBrandName || property.brokerName) && (
              <p className="mt-5 border-t border-black/10 pt-5 text-sm text-gray-600">
                Listed by{" "}
                <span className="font-semibold text-[var(--zcanopy-card-brown)]">
                  {property.brokerBrandName || property.brokerName}
                </span>
              </p>
            )}
          </section>

          {videos.length > 0 && (
            <section className="rounded-[1.25rem] border border-black/10 bg-[var(--zcanopy-surface)] p-4 shadow-sm md:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-2xl">
                  <Video size={20} />
                  Walkthrough
                </h2>
                <span className="text-xs font-medium text-gray-500">
                  {videoIndex + 1} / {videos.length}
                </span>
              </div>
              <div className="relative">
                <AspectRatioVideo src={videos[videoIndex]} className="rounded-2xl" />
                {videos.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous video"
                      onClick={() => setVideoIndex((prev) => Math.max(prev - 1, 0))}
                      disabled={videoIndex === 0}
                      className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--zcanopy-border)] bg-[var(--zcanopy-surface)]/90 text-[var(--zcanopy-card-brown)] shadow-[var(--shadow-lift)] backdrop-blur-sm disabled:opacity-40"
                    >
                      <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next video"
                      onClick={() => setVideoIndex((prev) => Math.min(prev + 1, videos.length - 1))}
                      disabled={videoIndex === videos.length - 1}
                      className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--zcanopy-border)] bg-[var(--zcanopy-surface)]/90 text-[var(--zcanopy-card-brown)] shadow-[var(--shadow-lift)] backdrop-blur-sm disabled:opacity-40"
                    >
                      <ChevronRight className="h-6 w-6" />
                    </button>
                  </>
                )}
              </div>
            </section>
          )}

          <section className="rounded-[1.25rem] border border-black/10 bg-[var(--zcanopy-surface)] p-4 shadow-sm md:p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-2xl">
              <MapPin size={20} />
              Location
            </h2>
            {lat != null && lng != null && lat !== 0 && lng !== 0 ? (
              canViewMap ? (
                <>
                  <div className="h-80 w-full overflow-hidden rounded-2xl">
                    <iframe
                      title={`Map of ${property.title}`}
                      src={`https://www.google.com/maps?q=${lat},${lng}&z=15&output=embed`}
                      className="h-full w-full border-0"
                      loading="lazy"
                      allowFullScreen
                    />
                  </div>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:border-[var(--zcanopy-primary)] hover:text-[var(--zcanopy-primary)]"
                  >
                    <ExternalLink size={16} />
                    Open in Google Maps
                  </a>
                </>
              ) : (
                <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-[var(--border-strong)]">
                  <iframe
                    title=""
                    aria-hidden="true"
                    tabIndex={-1}
                    src={`https://www.google.com/maps?q=${lat},${lng}&z=15&output=embed`}
                    className="pointer-events-none h-full w-full scale-110 border-0 opacity-70 blur-xl"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--zcanopy-surface)_55%,transparent)] backdrop-blur-[2px]">
                    <div className="flex max-w-xs flex-col items-center gap-3 px-6 text-center">
                      <MapPinOff size={26} className="text-[var(--zcanopy-primary)]" />
                      <p className="text-base font-semibold text-[var(--zcanopy-card-brown)]">
                        Exact pin unlocks after booking
                      </p>
                      <p className="text-sm text-[var(--zcanopy-muted)]">
                        Book this property to reveal its position and directions.
                      </p>
                    </div>
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 rounded-xl border border-black/10 bg-[var(--zcanopy-background)] px-4 py-3">
                  <MapPin size={18} className="text-[var(--zcanopy-primary)] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--zcanopy-card-brown)]">{property.location}</p>
                    {property.district && (
                      <p className="text-[12px] text-[var(--zcanopy-muted)] truncate">{property.district}</p>
                    )}
                    {property.subCounty && (
                      <p className="text-[12px] text-[var(--zcanopy-muted)] truncate">{property.subCounty}</p>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[var(--zcanopy-muted)]">
                  Exact coordinates not captured for this listing. The area above shows the listed location.
                </p>
              </div>
            )}
          </section>

          {bookedPropertyIds.has(id) && (
            <section className="rounded-[1.25rem] border border-black/10 bg-[var(--zcanopy-surface)] p-4 shadow-sm md:p-6">
              <h2 className="mb-4 flex items-center gap-2 font-display text-2xl">
                <MessageSquare size={20} />
                Reviews
              </h2>
              {averageRating > 0 && (
                <p className="mb-4 text-sm text-gray-600">
                  Average rating: <span className="font-semibold">{averageRating.toFixed(1)}</span> / 5
                </p>
              )}
              <div className="space-y-3">
                {comments.map((c) => (
                <article key={c.id} className="rounded-2xl border border-black/10 bg-[color-mix(in_srgb,var(--zcanopy-background)_70%,transparent)] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-[var(--zcanopy-card-brown)]">{c.customerName}</p>
                    <span className="text-xs text-gray-500">{new Date(c.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">{c.comment}</p>
                  <p className="mt-1 text-xs text-gray-500">Rating: {c.rating}/5</p>
                </article>
              ))}
              {comments.length === 0 && (
                <p className="text-sm text-gray-500">No comments yet. Be the first to review this property.</p>
              )}
            </div>
            <form onSubmit={handleCommentSubmit} className="mt-6 space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700">Name</label>
                <input
                  type="text"
                  required
                  value={commentForm.customerName}
                  onChange={(e) => setCommentForm({ ...commentForm, customerName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-black/10 bg-[var(--zcanopy-surface)] px-4 py-2.5 shadow-sm"
                  placeholder="Your name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Phone</label>
                <input
                  type="tel"
                  required
                  value={commentForm.customerPhone}
                  onChange={(e) => setCommentForm({ ...commentForm, customerPhone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-black/10 bg-[var(--zcanopy-surface)] px-4 py-2.5 shadow-sm"
                  placeholder="+256 700 000000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Email</label>
                <input
                  type="email"
                  value={commentForm.customerEmail}
                  onChange={(e) => setCommentForm({ ...commentForm, customerEmail: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-black/10 bg-[var(--zcanopy-surface)] px-4 py-2.5 shadow-sm"
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Rating</label>
                <StarRating
                  value={commentForm.rating}
                  onChange={(rating) => setCommentForm({ ...commentForm, rating })}
                  average={averageRating || undefined}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Comment</label>
                <textarea
                  required
                  value={commentForm.comment}
                  onChange={(e) => setCommentForm({ ...commentForm, comment: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-black/10 bg-[var(--zcanopy-surface)] px-4 py-2.5 shadow-sm"
                  rows={3}
                  placeholder="Share your experience..."
                />
              </div>
              <button type="submit" disabled={submittingComment} className="btn-primary w-full px-4 py-2.5 text-sm disabled:opacity-50">
                {submittingComment ? "Submitting..." : "Submit review"}
              </button>
            </form>
          </section>
        )}
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="rounded-[1.25rem] border border-black/10 bg-[var(--zcanopy-surface)] p-4 shadow-sm md:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--zcanopy-muted)]">Asking price</p>
            <p className="mt-1 font-display text-4xl text-[var(--zcanopy-primary)]">
              {property.price !== undefined ? formatUGX(property.price) : "Contact for price"}
            </p>
            <dl className="mt-5 space-y-3 border-t border-black/10 pt-5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Inspection fee</dt>
                <dd className="font-semibold text-[var(--zcanopy-card-brown)]">
                  {property.brokerBookingFee !== undefined ? formatUGX(property.brokerBookingFee) : "Set by broker"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Type</dt>
                <dd className="font-semibold text-[var(--zcanopy-card-brown)]">{property.propertyType}</dd>
              </div>
            </dl>
            {property.isAvailable ? (
              <TrackClick event={AnalyticsEvents.CheckoutInitiated} data={{ source: "property_detail" }}>
                <button type="button" onClick={openBooking} className="btn-primary mt-6 w-full px-4 py-3 text-sm">
                  Book · pay inspection fee
                </button>
              </TrackClick>
            ) : (
              <p className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                This listing is currently booked.
              </p>
            )}
            <BookingRefundNotice />
          </div>
        </aside>
      </div>

      <section aria-labelledby="related-searches-heading" className="mt-14">
        <h2 id="related-searches-heading" className="font-display text-3xl">
          Related listings
        </h2>
        <p className="mt-1 text-sm text-gray-500">Other listings you might like, matched by property type.</p>
        {related.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((r) => {
              const thumb = Array.isArray(r.imageUrl) && r.imageUrl.length ? toCdnUrl(r.imageUrl[0]) || r.imageUrl[0] : PLACEHOLDER;
              return (
                <Link
                  key={String(r.id)}
                  href={`/properties/${r.id}`}
                  className="group overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--zcanopy-surface)] shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:border-[var(--zcanopy-primary)]"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-gray-100">
                    <Image
                      src={thumb}
                      alt={r.title}
                      fill
                      sizes="(max-width: 1024px) 50vw, 320px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--zcanopy-primary)]">
                      {r.propertyType}
                    </p>
                    <h3 className="mt-1 truncate font-semibold text-[var(--zcanopy-card-brown)]">{r.title}</h3>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-gray-500">
                      <MapPin size={13} className="shrink-0" />
                      {r.location}
                    </p>
                    {r.price !== undefined && r.price !== null && (
                      <p className="mt-2 font-semibold text-[var(--zcanopy-primary)]">{formatUGX(r.price)}</p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--zcanopy-surface)] px-4 py-8 text-center">
            <p className="text-sm text-gray-500">No related listings found for this property type.</p>
            <p className="mt-1 text-xs text-[var(--zcanopy-muted)]">Try browsing all <Link href="/properties" className="font-medium text-[var(--zcanopy-primary)] hover:underline">available properties</Link>.</p>
          </div>
        )}
      </section>

      {property.isAvailable && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-black/10 bg-[color-mix(in_srgb,var(--zcanopy-surface)_96%,transparent)] px-3 py-2.5 backdrop-blur-md lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-display text-xl leading-none text-[var(--zcanopy-primary)]">
                {property.price !== undefined ? formatUGX(property.price) : "Contact"}
              </p>
              <p className="mt-0.5 text-[11px] text-gray-500 truncate">
                Inspection {property.brokerBookingFee !== undefined ? formatUGX(property.brokerBookingFee) : "fee"}
              </p>
            </div>
            <TrackClick event={AnalyticsEvents.CheckoutInitiated} data={{ source: "property_detail_mobile" }}>
              <button type="button" onClick={openBooking} className="btn-primary px-5 py-2.5 text-sm flex-shrink-0">
                Book viewing
              </button>
            </TrackClick>
          </div>
        </div>
      )}

      {selectedProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--zcanopy-surface)] p-6 shadow-[var(--shadow-lift)]">
            {needsAuth ? (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-[var(--zcanopy-card-brown)]">Sign in to book</h3>
                <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 text-sm text-gray-600">
                  <p>You need to be signed in to book a property. Please sign in or create an account to continue.</p>
                </div>
                {submitError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{submitError}</div>
                )}
                <div className="flex flex-col gap-3">
                  <Link
                    href={`/customer/signup?redirect=${authRedirect}`}
                    className="flex items-center justify-center rounded-xl bg-[var(--zcanopy-primary)] px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:opacity-90"
                  >
                    Create Account
                  </Link>
                  <Link
                    href={`/customer?redirect=${authRedirect}`}
                    className="flex items-center justify-center rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50"
                  >
                    Sign In
                  </Link>
                  <button type="button" onClick={closeBooking} className="btn-ghost px-4 py-2 text-sm">
                    Cancel
                  </button>
                </div>
              </div>
            ) : bookedProperty ? (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-[var(--zcanopy-card-brown)]">Booking Confirmed</h3>
                <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                  Your booking request has been submitted successfully.
                </div>
                <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 text-sm text-gray-600">
                  <p className="font-semibold text-[var(--zcanopy-card-brown)]">
                    Broker contact: {bookedProperty.brokerPhone || "Not provided"}
                  </p>
                  <p className="mt-2">
                    You will receive a message having an invoice code on both email and SMS showing your invoice payment
                    code.
                  </p>
                </div>
                <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 text-sm text-gray-600">
                  <p className="font-semibold text-[var(--zcanopy-card-brown)]">Complaints or inquiries</p>
                  <p className="mt-1">
                    If you have successfully made a payment but have not received an SMS or email, please contact us:
                  </p>
                  <p className="mt-1">
                    Email:{" "}
                    <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[var(--zcanopy-primary)]">
                      {SUPPORT_EMAIL}
                    </a>
                  </p>
                  <p>
                    Phone:{" "}
                    <a href="tel:+256741882818" className="text-[var(--zcanopy-primary)]">
                      +256 741 882 818
                    </a>
                  </p>
                </div>
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button type="button" onClick={closeBooking} className="btn-ghost px-4 py-2 text-sm">
                    Stay here
                  </button>
                  <button type="button" onClick={goToBookings} className="btn-primary px-4 py-2 text-sm">
                    View my booking
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h3 className="mb-4 text-lg font-semibold text-[var(--zcanopy-card-brown)]">
                  Book &amp; pay inspection fee: {selectedProperty.title}
                </h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 text-sm text-gray-600">
                    <p className="font-semibold text-[var(--zcanopy-card-brown)]">
                      Inspection fee:{" "}
                      {selectedProperty.brokerBookingFee !== undefined
                        ? formatUGX(selectedProperty.brokerBookingFee)
                        : "Not set"}
                    </p>
                    <p className="mt-2">
                      Paying it books your inspection. You will receive a message having an invoice code on both email and
                      SMS showing your invoice payment code.
                    </p>
                    <BookingRefundNotice />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Full Name</label>
                    <input
                      type="text"
                      required
                      value={form.customerName}
                      onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--zcanopy-surface)] px-4 py-2.5 shadow-sm"
                      placeholder="Your full name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={form.customerPhone}
                      onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--zcanopy-surface)] px-4 py-2.5 shadow-sm"
                      placeholder="+256 700 000000"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Email</label>
                    <input
                      type="email"
                      required
                      value={form.customerEmail}
                      onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--zcanopy-surface)] px-4 py-2.5 shadow-sm"
                      placeholder="you@example.com"
                    />
                  </div>
                  {paymentStatus && !submitError && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                      {paymentStatus}
                    </div>
                  )}
                  {submitError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{submitError}</div>
                  )}
                  {success && !submitError && (
                    <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{success}</div>
                  )}
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button type="button" onClick={closeBooking} disabled={submitting} className="btn-ghost px-4 py-2 text-sm disabled:opacity-50">
                      Cancel
                    </button>
                    <button type="submit" disabled={submitting} className="btn-primary px-4 py-2 text-sm disabled:opacity-50">
                      {submitting ? "Processing payment..." : "Pay inspection fee & book"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      <BookingResumeToast
        open={showResumeToast}
        onClose={() => setShowResumeToast(false)}
        onRestart={() => {
          setShowResumeToast(false);
          setNeedsAuth(false);
          openBooking();
        }}
      />
      <AuthPromptModal open={showAuthPrompt} onClose={() => setShowAuthPrompt(false)} />

      {galleryOpen && images.length > 0 && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 backdrop-blur-sm"
          onClick={closeGallery}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onMouseMove={handleMouseMove}
          onMouseDown={handleMouseDown}
          onWheel={handleWheel}
          role="dialog"
          aria-modal="true"
          aria-label="Image gallery"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              closeGallery();
            }}
            className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
            aria-label="Close gallery"
          >
            <X size={24} />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  prevImage();
                }}
                className="absolute left-4 z-10 h-12 w-12 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20"
                aria-label="Previous image"
              >
                <ChevronLeft size={24} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  nextImage();
                }}
                className="absolute right-4 z-10 h-12 w-12 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20"
                aria-label="Next image"
              >
                <ChevronRight size={24} />
              </button>
            </>
          )}

          <div
            className="relative max-h-[90vh] max-w-[90vw]"
            style={{
              transform: `scale(${galleryScale}) translate(${galleryTranslate.x / galleryScale}px, ${galleryTranslate.y / galleryScale}px)`,
              transformOrigin: "center center",
              transition: galleryDragging ? "none" : "transform 0.1s ease-out",
            }}
          >
            {/* Lightbox uses img so zoom/pan is not constrained by next/image. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[galleryIndex]}
              alt={`${property.title} ${galleryIndex + 1}`}
              className="max-h-[85vh] max-w-[90vw] object-contain"
              draggable="false"
            />
          </div>

          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-white/10 px-4 py-2 backdrop-blur-sm">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                zoomOut();
              }}
              className="p-1 text-white hover:text-gray-300"
              aria-label="Zoom out"
            >
              <ZoomOut size={20} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetZoom();
              }}
              className="p-1 text-white hover:text-gray-300"
              aria-label="Reset zoom"
            >
              <Minimize2 size={20} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                zoomIn();
              }}
              className="p-1 text-white hover:text-gray-300"
              aria-label="Zoom in"
            >
              <ZoomIn size={20} />
            </button>
            <span className="font-mono text-sm text-white">
              {galleryIndex + 1} / {images.length}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
