import { useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Gem,
  HeartHandshake,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  User,
  X,
} from 'lucide-react';
import type { PublicWebsiteData, SalonBookingRecord, WeddingBookingRecord } from '../types';
import { BrandLogo } from './BrandLogo';
import { AppWatermark } from './AppWatermark';
import { ThemeToggle, type AppTheme } from './ThemeToggle';
import { FacebookIcon, InstagramIcon, ThreadsIcon, TikTokIcon, XSocialIcon, YouTubeIcon } from './SocialIcons';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatSocialHandle, formatTanggalID, getJakartaNowParts, normalizeSocialUrl, safeImageUrl } from '../utils/format';

interface PublicWebsiteProps {
  data: PublicWebsiteData;
  theme: AppTheme;
  onToggleTheme: () => void;
  onOpenLogin: () => void;
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
}

export function PublicWebsite({ data, theme, onToggleTheme, onOpenLogin, onNotify }: PublicWebsiteProps) {
  const { settings, services, weddingPackages, gallery, testimonials, team, promotions } = data;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('beranda');
  const [serviceFilter, setServiceFilter] = useState('Semua');
  const [galleryFilter, setGalleryFilter] = useState('Semua');
  const [testiIdx, setTestiIdx] = useState(0);

  // Modals
  const [salonModalOpen, setSalonModalOpen] = useState(false);
  const [weddingModalOpen, setWeddingModalOpen] = useState(false);
  const [checkModalOpen, setCheckModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Salon booking form
  const { isoDate } = getJakartaNowParts();
  const [salonForm, setSalonForm] = useState({
    service_id: services[0]?.id || '',
    employee_id: team[0]?.id || '',
    booking_date: isoDate,
    start_time: '10:00',
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    payment_method: 'Bayar di Salon',
    payment_proof_note: '',
    notes: '',
  });
  const [salonResult, setSalonResult] = useState<SalonBookingRecord | null>(null);

  // Wedding booking form
  const [weddingForm, setWeddingForm] = useState({
    package_id: weddingPackages[0]?.id || '',
    groom_name: '',
    bride_name: '',
    phone: '',
    email: '',
    address: '',
    event_date: '',
    event_location: '',
    guest_count: 300,
    budget_estimate: '',
    notes: '',
  });
  const [weddingResult, setWeddingResult] = useState<WeddingBookingRecord | null>(null);

  // Status check
  const [checkCode, setCheckCode] = useState('');
  const [checkResult, setCheckResult] = useState<{ type: 'SALON' | 'WEDDING'; booking: SalonBookingRecord | WeddingBookingRecord } | null>(null);
  const [checkError, setCheckError] = useState('');

  const featuredServices = useMemo(() => services.filter((s) => s.featured).slice(0, 4), [services]);
  const serviceTabs = useMemo(() => {
    const cats = Array.from(new Set(services.map((s) => s.category)));
    return ['Semua', ...cats.slice(0, 6)];
  }, [services]);
  const filteredServices = useMemo(
    () => (serviceFilter === 'Semua' ? services : services.filter((s) => s.category === serviceFilter)),
    [services, serviceFilter]
  );
  const galleryTabs = ['Semua', 'Facial', 'Hair', 'Bridal', 'Wedding', 'Nail & Spa'];
  const filteredGallery = useMemo(
    () => (galleryFilter === 'Semua' ? gallery : gallery.filter((g) => g.category === galleryFilter)),
    [gallery, galleryFilter]
  );

  const openSalonBooking = (serviceId?: string) => {
    setSalonResult(null);
    setSalonForm((prev) => ({
      ...prev,
      service_id: serviceId || services[0]?.id || '',
      employee_id: team[0]?.id || '',
    }));
    setSalonModalOpen(true);
  };

  const openWeddingConsultation = (pkgId?: string) => {
    setWeddingResult(null);
    const pkg = weddingPackages.find((p) => p.id === pkgId) || weddingPackages[0];
    setWeddingForm((prev) => ({
      ...prev,
      package_id: pkg?.id || '',
      guest_count: pkg?.guest_count || 300,
    }));
    setWeddingModalOpen(true);
  };

  const handleSalonSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<SalonBookingRecord>('/api/public/bookings/salon', {
        method: 'POST',
        body: JSON.stringify(salonForm),
      });
      setSalonResult(res);
      onNotify('success', `Booking salon berhasil! Nomor booking: ${res.booking_number}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWeddingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<WeddingBookingRecord>('/api/public/bookings/wedding', {
        method: 'POST',
        body: JSON.stringify(weddingForm),
      });
      setWeddingResult(res);
      onNotify('success', `Permintaan konsultasi wedding tercatat! Kode: ${res.booking_number}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengirim konsultasi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async (e: FormEvent) => {
    e.preventDefault();
    setCheckError('');
    setCheckResult(null);
    if (!checkCode.trim()) return;
    try {
      const res = await apiFetch<{ type: 'SALON' | 'WEDDING'; booking: SalonBookingRecord | WeddingBookingRecord }>(
        `/api/public/bookings/check/${encodeURIComponent(checkCode.trim())}`
      );
      setCheckResult(res);
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : 'Nomor booking tidak ditemukan.');
    }
  };

  const waHref = `https://wa.me/${(settings.whatsapp || '').replace(/[^\d]/g, '')}?text=${encodeURIComponent(
    'Halo Beauty Care Me, saya ingin informasi layanan salon & paket wedding organizer.'
  )}`;
  const mapsHref = normalizeSocialUrl(settings.google_maps_url, 'maps');
  const igHref = normalizeSocialUrl(settings.instagram_url || settings.instagram, 'instagram');

  const socialLinks = useMemo(() => {
    const items = [
      {
        id: 'instagram',
        label: 'Instagram',
        handle: formatSocialHandle(settings.instagram || settings.instagram_url, 'Instagram'),
        href: normalizeSocialUrl(settings.instagram_url || settings.instagram, 'instagram'),
        icon: InstagramIcon,
        hoverClass: 'hover:bg-gradient-to-tr hover:from-[#F58529] hover:via-[#DD2A7B] hover:to-[#8134AF] hover:border-transparent hover:text-white',
        cardHover: 'hover:border-[#DD2A7B]/60 hover:bg-[#FFF0F6]',
        iconBg: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white',
      },
      {
        id: 'tiktok',
        label: 'TikTok',
        handle: formatSocialHandle(settings.tiktok_url, 'TikTok'),
        href: normalizeSocialUrl(settings.tiktok_url, 'tiktok'),
        icon: TikTokIcon,
        hoverClass: 'hover:bg-[#111111] hover:border-transparent hover:text-white',
        cardHover: 'hover:border-[#29213A]/50 hover:bg-slate-50',
        iconBg: 'bg-[#111111] text-white',
      },
      {
        id: 'facebook',
        label: 'Facebook',
        handle: formatSocialHandle(settings.facebook_url, 'Facebook'),
        href: normalizeSocialUrl(settings.facebook_url, 'facebook'),
        icon: FacebookIcon,
        hoverClass: 'hover:bg-[#1877F2] hover:border-transparent hover:text-white',
        cardHover: 'hover:border-[#1877F2]/50 hover:bg-blue-50/60',
        iconBg: 'bg-[#1877F2] text-white',
      },
      {
        id: 'youtube',
        label: 'YouTube',
        handle: formatSocialHandle(settings.youtube_url, 'YouTube'),
        href: normalizeSocialUrl(settings.youtube_url, 'youtube'),
        icon: YouTubeIcon,
        hoverClass: 'hover:bg-[#FF0000] hover:border-transparent hover:text-white',
        cardHover: 'hover:border-[#FF0000]/40 hover:bg-red-50/60',
        iconBg: 'bg-[#FF0000] text-white',
      },
      {
        id: 'threads',
        label: 'Threads',
        handle: formatSocialHandle(settings.threads_url, 'Threads'),
        href: normalizeSocialUrl(settings.threads_url, 'threads'),
        icon: ThreadsIcon,
        hoverClass: 'hover:bg-[#111111] hover:border-transparent hover:text-white',
        cardHover: 'hover:border-[#29213A]/40 hover:bg-slate-50',
        iconBg: 'bg-[#29213A] text-white',
      },
      {
        id: 'x',
        label: 'X (Twitter)',
        handle: formatSocialHandle(settings.x_url, 'X'),
        href: normalizeSocialUrl(settings.x_url, 'x'),
        icon: XSocialIcon,
        hoverClass: 'hover:bg-[#000000] hover:border-transparent hover:text-white',
        cardHover: 'hover:border-[#000000]/40 hover:bg-slate-50',
        iconBg: 'bg-[#000000] text-white',
      },
    ];
    return items.filter((item): item is typeof item & { href: string } => Boolean(item.href));
  }, [settings]);

  const navItems = [
    { id: 'beranda', label: 'Beranda' },
    { id: 'tentang', label: 'Tentang Kami' },
    { id: 'layanan', label: 'Layanan' },
    { id: 'wedding', label: 'Wedding' },
    { id: 'galeri', label: 'Galeri' },
    { id: 'testimoni', label: 'Testimoni' },
    { id: 'kontak', label: 'Kontak' },
  ];

  const currentTesti = testimonials[testiIdx % Math.max(1, testimonials.length)];

  return (
    <div className="min-h-screen bg-[#FFF8FB] text-[#29213A]">
      {/* NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-[#F6D5E5] bg-[#FFF5FA]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 h-[74px]">
          <BrandLogo
            size="md"
            logoUrl={settings.logo_url}
            companyName={settings.company_name}
            onClick={() => {
              setActiveNav('beranda');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={() => setActiveNav(item.id)}
                className={`px-3.5 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeNav === item.id
                    ? 'bg-[#E60073] text-white shadow-sm'
                    : 'text-[#29213A] hover:text-[#E60073] hover:bg-[#FCE4EF]'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="surface" />
            <button
              type="button"
              onClick={() => openSalonBooking()}
              className="inline-flex items-center gap-2 rounded-full bg-[#E60073] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C20060] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              <Calendar className="h-4 w-4" />
              Booking Online
            </button>
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-2 rounded-full border border-[#E6C5D5] bg-white px-4 py-2.5 text-sm font-semibold text-[#29213A] hover:border-[#E60073] hover:text-[#E60073] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="h-4 w-4" />
              Login Admin
            </button>
          </div>

          <div className="flex items-center gap-2 lg:hidden shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="surface" className="h-9 w-9 md:hidden" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-[#F6D5E5] bg-white p-2 text-[#29213A] cursor-pointer"
              aria-label="Menu Navigasi"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#F6D5E5] bg-white px-4 py-4 space-y-2 shadow-lg">
            <div className="grid grid-cols-2 gap-1.5">
              {navItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#29213A] hover:bg-[#FCE4EF]"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openSalonBooking();
                }}
                className="flex-1 rounded-full bg-[#E60073] py-2.5 text-sm font-semibold text-white"
              >
                Booking Online
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenLogin();
                }}
                className="flex-1 rounded-full border border-[#E6C5D5] py-2.5 text-sm font-semibold text-[#29213A]"
              >
                Login Admin
              </button>
            </div>
          </div>
        )}
      </header>

      {/* HERO SECTION */}
      <section id="beranda" className="relative overflow-hidden bg-[#FDF0F6]">
        <div className="relative mx-auto max-w-[1440px] min-h-[500px] lg:min-h-[540px] flex items-center">
          <img
            src={safeImageUrl(settings.hero_image_url) || '/src/assets/images/hero_beauty_care_1798012350498.jpg'}
            alt="Beauty Care Me Salon & Wedding Organizer"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center lg:object-[72%_25%]"
          />
          <div className="absolute inset-0 bcm-hero-overlay" />

          <div className="relative z-10 w-full px-6 sm:px-10 lg:px-16 py-12 lg:py-16 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-xl">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold leading-[1.08] tracking-tight text-balance">
                <span className="text-[#E60073]">Cantik, Sehat</span>
                <br />
                <span className="text-[#E60073]">&amp; </span>
                <span className="text-[#29213A]">Percaya Diri</span>
              </h1>
              <p className="mt-4 text-base sm:text-lg font-medium text-[#29213A]/90 max-w-md leading-relaxed">
                {settings.hero_subheadline}
              </p>

              <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm font-medium text-[#29213A]">
                {[
                  'Perawatan Wajah & Kulit',
                  'Hair Treatment & Styling',
                  'Manicure & Body Spa',
                  'Wedding Organizer & Bridal',
                ].map((pt) => (
                  <li key={pt} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#E60073] shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openSalonBooking()}
                  className="inline-flex items-center gap-2 rounded-full bg-[#E60073] px-6 py-3 text-sm font-semibold text-white hover:bg-[#C20060] transition-colors shadow-md cursor-pointer whitespace-nowrap"
                >
                  <Calendar className="h-4 w-4" />
                  Booking Salon
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openWeddingConsultation()}
                  className="inline-flex items-center gap-2 rounded-full border border-[#D4A64A] bg-white/90 px-6 py-3 text-sm font-semibold text-[#29213A] hover:bg-[#FFF9ED] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4 text-[#D4A64A]" />
                  Konsultasi Wedding
                </button>
              </div>
            </div>

            <div className="hidden xl:block self-start pt-4 pr-6 text-right -rotate-3">
              <p className="font-display italic text-3xl font-bold text-[#C2005B] leading-tight drop-shadow-sm">
                Your Beauty
                <br />
                Our Priority!
              </p>
              <div className="mt-1 h-0.5 w-36 ml-auto bg-[#E60073] rounded-full" />
            </div>
          </div>
        </div>
      </section>

      {/* 4-CARD TRUST STRIP (matching reference image 1) */}
      <section className="mx-auto max-w-[1380px] px-4 sm:px-6 -mt-5 relative z-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 rounded-2xl bg-white p-3.5 bcm-card-shadow bcm-soft-border">
          {[
            { icon: Gem, title: 'Profesional', desc: '& Berpengalaman' },
            { icon: ShieldCheck, title: 'Produk Aman', desc: '& Berkualitas' },
            { icon: Sparkles, title: 'Suasana Nyaman', desc: '& Elegan' },
            { icon: HeartHandshake, title: 'Pelayanan Ramah', desc: '& Personal' },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="flex items-center gap-3.5 rounded-xl bg-[#FCE4EF]/65 px-4 py-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#E60073] shadow-sm">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#29213A] leading-tight">{f.title}</p>
                  <p className="text-xs text-[#594A6B] mt-0.5">{f.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3-COLUMN PREVIEW (Layanan Unggulan | Galeri Kami | Testimoni Pelanggan) */}
      <section className="mx-auto max-w-[1380px] px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Layanan Unggulan */}
          <div className="lg:col-span-5">
            <div className="flex items-end justify-between pb-2.5 border-b-2 border-[#FCE4EF]">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#29213A]">Layanan Unggulan</h2>
                <div className="mt-1 h-0.5 w-20 bg-[#E60073]" />
              </div>
              <a href="#layanan" className="text-xs font-semibold text-[#E60073] hover:underline flex items-center gap-0.5 whitespace-nowrap">
                Lihat Semua <ChevronRight className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3.5">
              {featuredServices.map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => openSalonBooking(svc.id)}
                  className="group text-left rounded-xl bg-white overflow-hidden bcm-soft-border hover:border-[#E60073] transition-colors cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#FCE4EF]">
                    <img
                      src={safeImageUrl(svc.photo_url)}
                      alt={svc.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3">
                    <p className="text-xs text-[#7B2CBF] font-medium truncate">{svc.category}</p>
                    <p className="text-sm font-bold text-[#29213A] truncate mt-0.5">{svc.name}</p>
                    <p className="text-xs font-semibold text-[#E60073] tabular-nums mt-1">
                      {formatRupiah(svc.promo_price > 0 ? svc.promo_price : svc.normal_price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Galeri Kami */}
          <div className="lg:col-span-4">
            <div className="flex items-end justify-between pb-2.5 border-b-2 border-[#FCE4EF]">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#29213A]">Galeri Kami</h2>
                <div className="mt-1 h-0.5 w-16 bg-[#E60073]" />
              </div>
              <a href="#galeri" className="text-xs font-semibold text-[#E60073] hover:underline flex items-center gap-0.5 whitespace-nowrap">
                Lihat Semua <ChevronRight className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {gallery.slice(0, 4).map((g) => (
                <div key={g.id} className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#FCE4EF] bcm-soft-border">
                  <img
                    src={safeImageUrl(g.image_url)}
                    alt={g.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#29213A]/80 via-[#29213A]/35 to-transparent p-2.5">
                    <p className="text-xs font-semibold text-white truncate">{g.title}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Testimoni Pelanggan */}
          <div className="lg:col-span-3 flex flex-col">
            <div className="flex items-end justify-between pb-2.5 border-b-2 border-[#FCE4EF]">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#29213A]">Testimoni</h2>
                <div className="mt-1 h-0.5 w-16 bg-[#E60073]" />
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTestiIdx((i) => (i - 1 + testimonials.length) % Math.max(1, testimonials.length))}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FCE4EF] text-[#E60073] hover:bg-[#E60073] hover:text-white cursor-pointer"
                  aria-label="Testimoni sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTestiIdx((i) => (i + 1) % Math.max(1, testimonials.length))}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E60073] text-white hover:bg-[#C20060] cursor-pointer"
                  aria-label="Testimoni berikutnya"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            {currentTesti && (
              <div className="mt-4 flex-1 rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-0.5 text-[#D4A64A] mb-3">
                    {Array.from({ length: currentTesti.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-[#D4A64A]" />
                    ))}
                  </div>
                  <p className="text-sm text-[#29213A] leading-relaxed italic">“{currentTesti.comment}”</p>
                </div>
                <div className="mt-5 pt-4 border-t border-[#FCE4EF] flex items-center gap-3">
                  {safeImageUrl(currentTesti.photo_url) ? (
                    <img
                      src={safeImageUrl(currentTesti.photo_url)}
                      alt={currentTesti.customer_name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full object-cover shrink-0 border border-[#F6D5E5]"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-[#FCE4EF] text-[#E60073] text-sm font-bold flex items-center justify-center shrink-0">
                      {currentTesti.customer_name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#29213A] truncate">{currentTesti.customer_name}</p>
                    <p className="text-xs text-[#E60073] mt-0.5 truncate">{currentTesti.service_label}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* TENTANG KAMI */}
      <section id="tentang" className="bg-white border-y border-[#F6D5E5] py-16">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="grid grid-cols-2 gap-4">
            <img
              src="/src/assets/images/salon_hair_spa_1798012352534.jpg"
              alt="Interior Salon Beauty Care Me"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] w-full rounded-2xl object-cover bcm-soft-border"
            />
            <img
              src="/src/assets/images/bridal_makeup_portrait_1798012352263.jpg"
              alt="Rias Pengantin Beauty Care Me"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] w-full rounded-2xl object-cover mt-6 bcm-soft-border"
            />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#E60073]">Tentang Kami</p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#29213A] leading-tight">
              Satu Platform Elegan untuk Perawatan &amp; Hari Pernikahan
            </h2>
            <p className="mt-4 text-base text-[#594A6B] leading-relaxed">{settings.about_text}</p>
            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#FCE4EF] pt-6">
              <div>
                <p className="font-display text-2xl font-bold text-[#E60073] tabular-nums">{services.length}+</p>
                <p className="text-xs text-[#594A6B] mt-0.5">Layanan Salon</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#7B2CBF] tabular-nums">{weddingPackages.length}</p>
                <p className="text-xs text-[#594A6B] mt-0.5">Paket Wedding</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#D4A64A] tabular-nums">{team.length}</p>
                <p className="text-xs text-[#594A6B] mt-0.5">Tim Profesional</p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setCheckModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-[#E60073] px-5 py-2.5 text-sm font-semibold text-[#E60073] hover:bg-[#FCE4EF] cursor-pointer"
              >
                <Search className="h-4 w-4" />
                Cek Status Booking
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Chat WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* LAYANAN SALON */}
      <section id="layanan" className="mx-auto max-w-[1380px] px-4 sm:px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-sm font-semibold text-[#E60073]">Perawatan Salon</p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#29213A]">Layanan Salon Unggulan</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {serviceTabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setServiceFilter(tab)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  serviceFilter === tab
                    ? 'bg-[#E60073] text-white'
                    : 'bg-white border border-[#F6D5E5] text-[#29213A] hover:bg-[#FCE4EF]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredServices.map((svc) => (
            <div
              key={svc.id}
              className="rounded-2xl bg-white overflow-hidden bcm-soft-border flex flex-col justify-between hover:border-[#E60073] transition-colors"
            >
              <div>
                <div className="aspect-[16/10] bg-[#FCE4EF] overflow-hidden">
                  <img
                    src={safeImageUrl(svc.photo_url)}
                    alt={svc.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between text-xs text-[#594A6B] mb-1">
                    <span className="font-semibold text-[#7B2CBF]">{svc.category}</span>
                    <span className="flex items-center gap-1 tabular-nums">
                      <Clock className="h-3.5 w-3.5" /> {svc.duration_minutes} menit
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#29213A]">{svc.name}</h3>
                  <p className="mt-1.5 text-sm text-[#594A6B] leading-relaxed line-clamp-2">{svc.description}</p>
                </div>
              </div>
              <div className="px-5 pb-5 pt-2 flex items-center justify-between border-t border-[#FCE4EF]/70">
                <div>
                  {svc.promo_price > 0 ? (
                    <>
                      <p className="text-xs text-slate-400 line-through tabular-nums">{formatRupiah(svc.normal_price)}</p>
                      <p className="text-base font-bold text-[#E60073] tabular-nums">{formatRupiah(svc.promo_price)}</p>
                    </>
                  ) : (
                    <p className="text-base font-bold text-[#E60073] tabular-nums">{formatRupiah(svc.normal_price)}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openSalonBooking(svc.id)}
                  className="rounded-full bg-[#E60073] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C20060] cursor-pointer whitespace-nowrap"
                >
                  Pilih &amp; Booking
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* PAKET WEDDING ORGANIZER */}
      <section id="wedding" className="bcm-wedding-section py-16 border-y border-[#F6D5E5]">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-sm font-semibold text-[#7B2CBF]">Wedding Organizer Terintegrasi</p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#29213A]">
              Paket Pernikahan Impian Anda
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#594A6B]">
              Setiap paket sudah terhubung dengan jadwal bridal makeup, perawatan prewedding salon, koordinasi vendor, serta kontrol anggaran transparan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {weddingPackages.map((pkg, idx) => (
              <div
                key={pkg.id}
                className={`rounded-2xl bg-white overflow-hidden flex flex-col justify-between bcm-card-shadow ${
                  idx === 2 ? 'ring-2 ring-[#D4A64A]' : 'bcm-soft-border'
                }`}
              >
                <div>
                  <div className="aspect-[16/10] overflow-hidden bg-[#FCE4EF]">
                    <img
                      src={safeImageUrl(pkg.photo_url)}
                      alt={pkg.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-semibold text-[#D4A64A]">{pkg.category} · {pkg.guest_count} Tamu</p>
                    <h3 className="mt-1 font-display text-xl font-bold text-[#29213A]">{pkg.name}</h3>
                    <p className="mt-1.5 text-lg font-bold text-[#E60073] tabular-nums">{formatRupiah(pkg.price)}</p>
                    <p className="mt-2 text-xs text-[#594A6B] leading-relaxed">{pkg.description}</p>
                    <ul className="mt-4 space-y-1.5 text-xs text-[#29213A] border-t border-[#FCE4EF] pt-3">
                      <li className="flex gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#E60073] shrink-0 mt-0.5" /><span>{pkg.decoration}</span></li>
                      <li className="flex gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#E60073] shrink-0 mt-0.5" /><span>{pkg.makeup}</span></li>
                      <li className="flex gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#E60073] shrink-0 mt-0.5" /><span>{pkg.catering}</span></li>
                      <li className="flex gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#D4A64A] shrink-0 mt-0.5" /><span className="font-medium">Bonus: {pkg.bonus}</span></li>
                    </ul>
                  </div>
                </div>
                <div className="p-5 pt-0">
                  <button
                    type="button"
                    onClick={() => openWeddingConsultation(pkg.id)}
                    className="w-full rounded-full bg-[#7B2CBF] py-2.5 text-sm font-semibold text-white hover:bg-[#61209B] transition-colors cursor-pointer"
                  >
                    Konsultasi Paket Ini
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* GALERI */}
      <section id="galeri" className="mx-auto max-w-[1380px] px-4 sm:px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-sm font-semibold text-[#E60073]">Portofolio</p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#29213A]">Galeri Perawatan &amp; Pernikahan</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {galleryTabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setGalleryFilter(tab)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  galleryFilter === tab
                    ? 'bg-[#E60073] text-white'
                    : 'bg-white border border-[#F6D5E5] text-[#29213A] hover:bg-[#FCE4EF]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGallery.map((item) => (
            <div key={item.id} className="group rounded-2xl overflow-hidden bg-white bcm-soft-border">
              <div className="aspect-[4/3] overflow-hidden bg-[#FCE4EF]">
                <img
                  src={safeImageUrl(item.image_url)}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-[#E60073]">{item.category}</p>
                <h3 className="text-base font-bold text-[#29213A] mt-0.5">{item.title}</h3>
                <p className="text-xs text-[#594A6B] mt-1">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* PROMO & PENAWARAN */}
      {promotions.length > 0 && (
        <section className="bg-white border-y border-[#F6D5E5] py-14">
          <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
            <h2 className="font-display text-3xl font-bold text-[#29213A] mb-6">Promo &amp; Penawaran Spesial</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {promotions.map((promo) => (
                <div key={promo.id} className="rounded-2xl bg-[#FFF5FA] p-6 bcm-soft-border flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#7B2CBF]">{promo.promo_type} · {promo.business_unit}</p>
                    <h3 className="mt-1 text-lg font-bold text-[#29213A]">{promo.title}</h3>
                    <p className="mt-2 text-sm text-[#594A6B]">{promo.description}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between pt-3 border-t border-[#F6D5E5]">
                    <span className="font-mono-num text-sm font-bold text-[#E60073]">{promo.code}</span>
                    <button
                      type="button"
                      onClick={() => openSalonBooking()}
                      className="text-xs font-semibold text-[#29213A] hover:text-[#E60073] cursor-pointer"
                    >
                      Gunakan Sekarang →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TIM PROFESIONAL */}
      <section className="mx-auto max-w-[1380px] px-4 sm:px-6 py-16">
        <div className="text-center max-w-xl mx-auto mb-10">
          <p className="text-sm font-semibold text-[#E60073]">Tim Kami</p>
          <h2 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#29213A]">Terapis, MUA &amp; Tim WO Profesional</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {team.map((emp) => (
            <div key={emp.id} className="rounded-2xl bg-white p-3.5 text-center bcm-soft-border">
              <div className="mx-auto h-20 w-20 rounded-full overflow-hidden bg-[#FCE4EF] ring-2 ring-[#FCE4EF]">
                <img
                  src={safeImageUrl(emp.photo_url)}
                  alt={emp.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <h3 className="mt-3 text-sm font-bold text-[#29213A] leading-snug">{emp.name}</h3>
              <p className="text-xs text-[#E60073] font-medium mt-0.5">{emp.position}</p>
              <p className="text-[11px] text-[#594A6B] mt-1 line-clamp-2">{emp.specialty}</p>
            </div>
          ))}
        </div>
      </section>

      {/* TESTIMONI GRID */}
      <section id="testimoni" className="bg-[#FCE4EF]/40 border-y border-[#F6D5E5] py-16">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-10">
            <p className="text-sm font-semibold text-[#E60073]">Testimoni Pelanggan</p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#29213A]">Cerita Manis dari Klien Kami</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {testimonials.map((t) => (
              <div key={t.id} className="rounded-2xl bg-white p-5 bcm-soft-border flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-0.5 text-[#D4A64A] mb-2.5">
                    {Array.from({ length: t.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-[#D4A64A]" />
                    ))}
                  </div>
                  <p className="text-sm text-[#29213A] leading-relaxed">“{t.comment}”</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#FCE4EF] flex items-center gap-3">
                  {safeImageUrl(t.photo_url) ? (
                    <img
                      src={safeImageUrl(t.photo_url)}
                      alt={t.customer_name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full object-cover shrink-0 border border-[#F6D5E5]"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-[#FCE4EF] text-[#E60073] text-sm font-bold flex items-center justify-center shrink-0">
                      {t.customer_name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#29213A] truncate">{t.customer_name}</p>
                    <p className="text-xs text-[#E60073] truncate">{t.service_label}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MEDIA SOSIAL RESMI */}
      {(socialLinks.length > 0 || waHref) && (
        <section className="bg-white border-t border-[#F6D5E5] py-12">
          <div className="mx-auto max-w-[1380px] px-4 sm:px-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <p className="text-sm font-semibold text-[#E60073]">Terhubung dengan Kami</p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#29213A]">
                Ikuti Media Sosial Resmi {settings.company_name || 'Beauty Care Me'}
              </h2>
              <p className="mt-1 text-sm text-[#594A6B]">
                Lihat hasil perawatan terbaru, inspirasi pernikahan, dan promo eksklusif setiap hari.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {socialLinks.map((soc) => {
                const Icon = soc.icon;
                return (
                  <a
                    key={soc.id}
                    href={soc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${soc.label} ${settings.company_name || 'Beauty Care Me'}`}
                    className={`inline-flex items-center gap-2.5 rounded-2xl border border-[#F6D5E5] bg-[#FFF8FB] px-4 py-2.5 transition-all ${soc.cardHover}`}
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm ${soc.iconBg}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="leading-tight">
                      <span className="block text-xs font-bold text-[#29213A]">{soc.label}</span>
                      <span className="block text-[11px] text-[#594A6B] max-w-[130px] truncate">{soc.handle}</span>
                    </span>
                  </a>
                );
              })}
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp Beauty Care Me"
                className="inline-flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 transition-all hover:bg-emerald-50 hover:border-emerald-400"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <span className="leading-tight">
                  <span className="block text-xs font-bold text-[#29213A]">WhatsApp</span>
                  <span className="block text-[11px] text-emerald-700">Chat Langsung</span>
                </span>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* KONTAK & FOOTER */}
      <footer id="kontak" className="bg-[#29213A] text-white">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <BrandLogo
              size="lg"
              tone="dark"
              logoUrl={settings.logo_url}
              companyName={settings.company_name || 'Beauty Care Me'}
              onClick={() => {
                setActiveNav('beranda');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            <p className="mt-3 text-sm text-pink-100/80 leading-relaxed max-w-sm">
              {settings.tagline}. Perawatan kecantikan modern dan layanan Wedding Organizer profesional terintegrasi.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#E60073] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C20060]"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Kami
              </a>
              <button
                type="button"
                onClick={onOpenLogin}
                className="rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
              >
                Portal Admin
              </button>
            </div>
            {socialLinks.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {socialLinks.map((soc) => {
                  const Icon = soc.icon;
                  return (
                    <a
                      key={soc.id}
                      href={soc.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Kunjungi ${soc.label}`}
                      aria-label={soc.label}
                      className={`flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-pink-100 transition-all ${soc.hoverClass}`}
                    >
                      <Icon className="h-4 w-4" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3 text-sm text-pink-100/85">
            <h3 className="font-bold text-white mb-2">Kontak &amp; Lokasi</h3>
            {mapsHref ? (
              <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2.5 hover:text-[#FF85B8] transition-colors">
                <MapPin className="h-4 w-4 text-[#FF62AC] shrink-0 mt-0.5" />
                <span className="inline-flex items-center gap-1 flex-wrap">{settings.address} <ExternalLink className="h-3 w-3 opacity-75" /></span>
              </a>
            ) : (
              <p className="flex items-start gap-2.5"><MapPin className="h-4 w-4 text-[#FF62AC] shrink-0 mt-0.5" /><span>{settings.address}</span></p>
            )}
            <p className="flex items-center gap-2.5"><Clock className="h-4 w-4 text-[#FF62AC] shrink-0" /><span>{settings.opening_hours}</span></p>
            <a href={`mailto:${settings.email}`} className="flex items-center gap-2.5 hover:text-[#FF85B8] transition-colors"><Mail className="h-4 w-4 text-[#FF62AC] shrink-0" /><span>{settings.email}</span></a>
            {igHref ? (
              <a href={igHref} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 hover:text-[#FF85B8] transition-colors">
                <InstagramIcon className="h-4 w-4 text-[#FF62AC] shrink-0" />
                <span>{settings.instagram || formatSocialHandle(settings.instagram_url, 'Instagram')}</span>
              </a>
            ) : (
              <p className="flex items-center gap-2.5"><InstagramIcon className="h-4 w-4 text-[#FF62AC] shrink-0" /><span>{settings.instagram}</span></p>
            )}
          </div>

          <div className="space-y-2.5 text-sm text-pink-100/85">
            <h3 className="font-bold text-white mb-2">Akses Cepat</h3>
            <button type="button" onClick={() => openSalonBooking()} className="block hover:text-[#FF85B8] cursor-pointer">Booking Salon Online</button>
            <button type="button" onClick={() => openWeddingConsultation()} className="block hover:text-[#FF85B8] cursor-pointer">Konsultasi Wedding Organizer</button>
            <button type="button" onClick={() => setCheckModalOpen(true)} className="block hover:text-[#FF85B8] cursor-pointer">Cek Status Booking</button>
            <p className="pt-3 text-xs text-pink-200/70">Pembayaran resmi: {settings.bank_name} {settings.bank_account} a.n. {settings.bank_holder}</p>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 px-4 text-center text-xs text-pink-100/60 space-y-1.5">
          <p>© 2026 {settings.company_name || 'Beauty Care Me'} — Beauty Salon &amp; Wedding Organizer. Zona Waktu Asia/Jakarta.</p>
          <AppWatermark variant="footer-dark" />
        </div>
      </footer>

      {/* MODAL BOOKING SALON */}
      {salonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 backdrop-blur-[2px] p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl border border-[#F6D5E5] my-8">
            <div className="flex items-center justify-between border-b border-[#FCE4EF] pb-3 mb-4">
              <div>
                <h3 className="font-display text-xl font-bold text-[#29213A]">Booking Online Salon</h3>
                <p className="text-xs text-[#594A6B]">Pilih layanan, jadwal, dan terapis favorit Anda</p>
              </div>
              <button type="button" onClick={() => setSalonModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            {salonResult ? (
              <div className="text-center py-6 space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h4 className="text-xl font-bold text-[#29213A]">Booking Berhasil Dibuat</h4>
                <p className="text-sm text-[#594A6B]">Simpan nomor booking berikut untuk pengecekan status:</p>
                <div className="mx-auto inline-block rounded-xl bg-[#FCE4EF] px-6 py-3 font-mono-num text-xl font-bold text-[#E60073]">
                  {salonResult.booking_number}
                </div>
                <div className="text-sm text-[#29213A] bg-[#FFF8FB] rounded-xl p-4 text-left space-y-1 border border-[#F6D5E5]">
                  <p><span className="text-[#594A6B]">Layanan:</span> <strong>{salonResult.service_name}</strong></p>
                  <p><span className="text-[#594A6B]">Jadwal:</span> {formatTanggalID(salonResult.booking_date)} · {salonResult.start_time} - {salonResult.end_time}</p>
                  <p><span className="text-[#594A6B]">Terapis:</span> {salonResult.employee_name}</p>
                  <p><span className="text-[#594A6B]">Estimasi Biaya:</span> <strong className="text-[#E60073]">{formatRupiah(salonResult.price)}</strong></p>
                  <p><span className="text-[#594A6B]">Status:</span> {salonResult.status}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSalonModalOpen(false)}
                  className="rounded-full bg-[#E60073] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            ) : (
              <form onSubmit={handleSalonSubmit} className="space-y-3.5 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-[#29213A] mb-1">Layanan Salon</label>
                  <select
                    required
                    value={salonForm.service_id}
                    onChange={(e) => setSalonForm({ ...salonForm, service_id: e.target.value })}
                    className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#E60073]/30"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.duration_minutes} mnt) — {formatRupiah(s.promo_price > 0 ? s.promo_price : s.normal_price)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#29213A] mb-1">Tanggal</label>
                    <input
                      type="date"
                      required
                      min={isoDate}
                      value={salonForm.booking_date}
                      onChange={(e) => setSalonForm({ ...salonForm, booking_date: e.target.value })}
                      className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#29213A] mb-1">Jam Mulai</label>
                    <input
                      type="time"
                      required
                      value={salonForm.start_time}
                      onChange={(e) => setSalonForm({ ...salonForm, start_time: e.target.value })}
                      className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#29213A] mb-1">Terapis / MUA</label>
                    <select
                      value={salonForm.employee_id}
                      onChange={(e) => setSalonForm({ ...salonForm, employee_id: e.target.value })}
                      className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                    >
                      {team.map((emp) => (
                        <option key={emp.id} value={emp.id}>{emp.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#29213A] mb-1">Nama Lengkap</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Riska Amelia"
                      value={salonForm.customer_name}
                      onChange={(e) => setSalonForm({ ...salonForm, customer_name: e.target.value })}
                      className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#29213A] mb-1">No. WhatsApp / HP</label>
                    <input
                      type="tel"
                      required
                      placeholder="0812xxxxxxxx"
                      value={salonForm.customer_phone}
                      onChange={(e) => setSalonForm({ ...salonForm, customer_phone: e.target.value })}
                      className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#29213A] mb-1">Metode Pembayaran</label>
                    <select
                      value={salonForm.payment_method}
                      onChange={(e) => setSalonForm({ ...salonForm, payment_method: e.target.value })}
                      className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                    >
                      <option>Bayar di Salon</option>
                      <option>Transfer Bank</option>
                      <option>QRIS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#29213A] mb-1">Catatan Bukti Bayar (opsional)</label>
                    <input
                      type="text"
                      placeholder="No. referensi transfer / pengirim"
                      value={salonForm.payment_proof_note}
                      onChange={(e) => setSalonForm({ ...salonForm, payment_proof_note: e.target.value })}
                      className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#29213A] mb-1">Catatan Khusus</label>
                  <textarea
                    rows={2}
                    placeholder="Preferensi kulit, warna nail art, atau permintaan khusus..."
                    value={salonForm.notes}
                    onChange={(e) => setSalonForm({ ...salonForm, notes: e.target.value })}
                    className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                  />
                </div>
                <div className="flex justify-end gap-2.5 pt-2">
                  <button type="button" onClick={() => setSalonModalOpen(false)} className="rounded-full border border-slate-200 px-5 py-2 text-sm font-medium cursor-pointer">
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-full bg-[#E60073] px-6 py-2 text-sm font-semibold text-white hover:bg-[#C20060] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Memproses...' : 'Kirim Booking'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL KONSULTASI WEDDING */}
      {weddingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 backdrop-blur-[2px] p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl border border-[#F6D5E5] my-8">
            <div className="flex items-center justify-between border-b border-[#FCE4EF] pb-3 mb-4">
              <div>
                <h3 className="font-display text-xl font-bold text-[#29213A]">Konsultasi Wedding Organizer</h3>
                <p className="text-xs text-[#594A6B]">Terintegrasi langsung dengan layanan bridal &amp; salon</p>
              </div>
              <button type="button" onClick={() => setWeddingModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            {weddingResult ? (
              <div className="text-center py-6 space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-purple-50 text-[#7B2CBF]">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h4 className="text-xl font-bold text-[#29213A]">Jadwal Konsultasi Diterima</h4>
                <div className="mx-auto inline-block rounded-xl bg-purple-50 px-6 py-3 font-mono-num text-xl font-bold text-[#7B2CBF]">
                  {weddingResult.booking_number}
                </div>
                <p className="text-sm text-[#594A6B] max-w-sm mx-auto">
                  Tim Wedding Organizer kami akan segera menghubungi Anda untuk konfirmasi paket <strong>{weddingResult.package_name}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setWeddingModalOpen(false)}
                  className="rounded-full bg-[#7B2CBF] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            ) : (
              <form onSubmit={handleWeddingSubmit} className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-[#29213A] mb-1">Paket Wedding Pilihan</label>
                  <select
                    required
                    value={weddingForm.package_id}
                    onChange={(e) => setWeddingForm({ ...weddingForm, package_id: e.target.value })}
                    className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                  >
                    {weddingPackages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.guest_count} tamu) — {formatRupiah(p.price)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input required placeholder="Nama Calon Pengantin Wanita" value={weddingForm.bride_name} onChange={(e) => setWeddingForm({ ...weddingForm, bride_name: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
                  <input required placeholder="Nama Calon Pengantin Pria" value={weddingForm.groom_name} onChange={(e) => setWeddingForm({ ...weddingForm, groom_name: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input required type="tel" placeholder="No. WhatsApp / HP" value={weddingForm.phone} onChange={(e) => setWeddingForm({ ...weddingForm, phone: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
                  <input type="email" placeholder="Email (opsional)" value={weddingForm.email} onChange={(e) => setWeddingForm({ ...weddingForm, email: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#29213A] mb-1">Rencana Tanggal Acara</label>
                    <input required type="date" min={isoDate} value={weddingForm.event_date} onChange={(e) => setWeddingForm({ ...weddingForm, event_date: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#29213A] mb-1">Estimasi Jumlah Tamu</label>
                    <input type="number" min={50} value={weddingForm.guest_count} onChange={(e) => setWeddingForm({ ...weddingForm, guest_count: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                  </div>
                </div>
                <input placeholder="Lokasi / Gedung Acara (opsional)" value={weddingForm.event_location} onChange={(e) => setWeddingForm({ ...weddingForm, event_location: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                <textarea rows={2} placeholder="Tema warna, catatan adat, atau pertanyaan tambahan..." value={weddingForm.notes} onChange={(e) => setWeddingForm({ ...weddingForm, notes: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                <div className="flex justify-end gap-2.5 pt-2">
                  <button type="button" onClick={() => setWeddingModalOpen(false)} className="rounded-full border border-slate-200 px-5 py-2 text-sm font-medium cursor-pointer">Batal</button>
                  <button type="submit" disabled={submitting} className="rounded-full bg-[#7B2CBF] px-6 py-2 text-sm font-semibold text-white hover:bg-[#61209B] cursor-pointer">
                    {submitting ? 'Mengirim...' : 'Kirim Konsultasi'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL CEK STATUS */}
      {checkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-[#F6D5E5]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-xl font-bold text-[#29213A]">Cek Status Booking</h3>
              <button type="button" onClick={() => setCheckModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCheckStatus} className="flex gap-2">
              <input
                placeholder="Masukkan kode BKG-... / WED-..."
                value={checkCode}
                onChange={(e) => setCheckCode(e.target.value)}
                className="flex-1 rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm"
              />
              <button type="submit" className="rounded-xl bg-[#E60073] px-4 py-2 text-sm font-semibold text-white cursor-pointer">Cek</button>
            </form>
            {checkError && <p className="mt-3 text-sm text-rose-600">{checkError}</p>}
            {checkResult && (
              <div className="mt-4 rounded-xl bg-[#FFF8FB] border border-[#F6D5E5] p-4 text-sm space-y-1.5">
                <p className="text-xs font-bold text-[#E60073]">{checkResult.type === 'SALON' ? 'Booking Salon' : 'Booking Wedding'}</p>
                <p className="font-mono-num font-bold">{checkResult.booking.booking_number}</p>
                <p>Status: <strong>{checkResult.booking.status}</strong></p>
                {checkResult.type === 'SALON' ? (
                  <>
                    <p>Layanan: {(checkResult.booking as SalonBookingRecord).service_name}</p>
                    <p>Jadwal: {formatTanggalID((checkResult.booking as SalonBookingRecord).booking_date)} · {(checkResult.booking as SalonBookingRecord).start_time}</p>
                  </>
                ) : (
                  <>
                    <p>Pasangan: {(checkResult.booking as WeddingBookingRecord).bride_name} &amp; {(checkResult.booking as WeddingBookingRecord).groom_name}</p>
                    <p>Paket: {(checkResult.booking as WeddingBookingRecord).package_name}</p>
                    <p>Tanggal: {formatTanggalID((checkResult.booking as WeddingBookingRecord).event_date)}</p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
