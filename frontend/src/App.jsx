import React, { useEffect, useMemo, useState } from "react";
import { api, buildQuery, clearToken, getToken, setToken } from "./api.js";

const blankEvent = {
  code: "",
  name: "",
  venue: "",
  category: "concert",
  starts_at: "",
  price: "499",
  seats_available: "40",
  cover_image: "",
  banner_image: "",
};

const POSTER_THEMES = {
  concert: {
    gradient: "from-[#5A0B14] via-[#26070B] to-[#0B0B0F]",
    accent: "#E53935",
    tagline: "LIVE ARENA TOUR",
    glyph: "♪",
  },
  conference: {
    gradient: "from-[#3B0D1E] via-[#1C0A14] to-[#0B0B0F]",
    accent: "#FF5252",
    tagline: "KEYNOTE SUMMIT",
    glyph: "◈",
  },
  sports: {
    gradient: "from-[#681212] via-[#270909] to-[#0B0B0F]",
    accent: "#FF3B30",
    tagline: "CHAMPIONSHIP NIGHT",
    glyph: "★",
  },
  theatre: {
    gradient: "from-[#4A0E1B] via-[#1F080E] to-[#0B0B0F]",
    accent: "#E53935",
    tagline: "PREMIERE SHOWCASE",
    glyph: "❖",
  },
  other: {
    gradient: "from-[#451018] via-[#1B090C] to-[#0B0B0F]",
    accent: "#E53935",
    tagline: "SPECIAL EXPERIENCE",
    glyph: "✦",
  },
};

const STADIUM_ENDS = [
  { id: "west", label: "West", prefix: "W", subtitle: "West Pavilion Stand" },
  { id: "south", label: "South", prefix: "S", subtitle: "South End Gallery" },
  { id: "north", label: "North", prefix: "N", subtitle: "North Members Stand" },
  { id: "east", label: "East", prefix: "E", subtitle: "East Upper Tier" },
];

const formatMoney = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const parseApiDate = (value) => new Date(value?.endsWith("Z") ? value : `${value}Z`);
const toLocalInput = (value) => {
  const date = parseApiDate(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function compressImageToDataUrl(file, maxWidth = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function DemoPaymentQr({ payload, amount }) {
  const size = 25;
  const cells = useMemo(() => {
    let seed = 2166136261;
    for (let i = 0; i < payload.length; i += 1) {
      seed ^= payload.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }

    const isFinder = (r, c, fr, fc) => {
      const dr = r - fr;
      const dc = c - fc;
      if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
      return false;
    };

    const grid = [];
    for (let r = 0; r < size; r += 1) {
      const row = [];
      for (let c = 0; c < size; c += 1) {
        const tl = isFinder(r, c, 0, 0);
        const tr = isFinder(r, c, 0, size - 7);
        const bl = isFinder(r, c, size - 7, 0);
        if (tl !== null) {
          row.push(tl);
          continue;
        }
        if (tr !== null) {
          row.push(tr);
          continue;
        }
        if (bl !== null) {
          row.push(bl);
          continue;
        }
        if ((r === 7 && c <= 7) || (c === 7 && r <= 7) || (r === 7 && c >= size - 8) || (c === size - 8 && r <= 7) || (r === size - 8 && c <= 7) || (c === 7 && r >= size - 8)) {
          row.push(false);
          continue;
        }
        if (r >= 10 && r <= 14 && c >= 10 && c <= 14) {
          row.push(false);
          continue;
        }
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        row.push(((seed >>> 0) + r * 31 + c * 17) % 3 !== 0);
      }
      grid.push(row);
    }
    return grid;
  }, [payload]);

  return (
    <div className="relative mx-auto w-52 h-52 rounded-2xl bg-white p-3.5 shadow-[0_0_35px_rgba(229,57,53,0.3)]">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full shape-rendering-crispEdges">
        {cells.map((row, r) =>
          row.map((dark, c) =>
            dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0B0B0F" /> : null
          )
        )}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="rounded-lg bg-[#E53935] px-2 py-0.5 text-[10px] font-extrabold text-white shadow">
          ₹{Math.round(amount)}
        </div>
      </div>
    </div>
  );
}

function PosterArtwork({ event, compact = false }) {
  const theme = POSTER_THEMES[event.category?.toLowerCase()] || POSTER_THEMES.other;
  const started = parseApiDate(event.starts_at) <= new Date();
  const soldOut = event.seats_available < 1;
  const hasCover = Boolean(event.cover_image);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${theme.gradient} border border-white/10 select-none ${
        compact ? "h-44 rounded-xl" : "aspect-[3/4] rounded-2xl"
      }`}
    >
      {hasCover ? (
        <>
          <img
            src={event.cover_image}
            alt={event.name}
            className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0F] via-[#0B0B0F]/35 to-black/45" />
        </>
      ) : (
        <>
          <div
            className="absolute -top-10 -right-10 h-36 w-36 rounded-full opacity-30 blur-2xl"
            style={{ backgroundColor: theme.accent }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(229,57,53,0.22),transparent_65%)]" />
        </>
      )}

      {/* Top badges */}
      <div className="relative z-10 flex items-center justify-between p-3">
        <span className="rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-red-400 backdrop-blur-sm border border-red-500/20">
          {event.category}
        </span>
        <span className="rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-mono text-zinc-200 backdrop-blur-sm">
          {event.code}
        </span>
      </div>

      {/* Center / Bottom poster content */}
      <div className="relative z-10 flex h-[calc(100%-3rem)] flex-col justify-between p-4 pt-1">
        {!hasCover ? (
          <div className="my-auto text-center">
            <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-xl text-red-400 shadow-[0_0_25px_rgba(229,57,53,0.35)]">
              {theme.glyph}
            </div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-red-400/90">
              {theme.tagline}
            </p>
            <h4 className="mt-1.5 line-clamp-2 font-['Outfit'] text-lg font-extrabold uppercase leading-tight tracking-wide text-white drop-shadow">
              {event.name}
            </h4>
          </div>
        ) : (
          <div className="mt-auto mb-2">
            <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-red-400 drop-shadow">
              {theme.tagline}
            </p>
            <h4 className="mt-0.5 line-clamp-2 font-['Outfit'] text-base font-extrabold uppercase leading-tight text-white drop-shadow">
              {event.name}
            </h4>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-white/15 pt-2.5 text-[11px] text-zinc-200">
          <span className="truncate max-w-[65%]">{event.venue}</span>
          <span className="font-semibold text-red-400">{event.seats_available} left</span>
        </div>
      </div>

      {(soldOut || started) && (
        <div className="absolute right-3 top-11 z-20 rounded bg-[#E53935] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-lg">
          {started ? "Started" : "Sold Out"}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authSlide, setAuthSlide] = useState(0);

  const [activeTab, setActiveTab] = useState("home");
  const [viewMode, setViewMode] = useState("grid");
  const [carouselIdx, setCarouselIdx] = useState(0);

  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [stadiumEnd, setStadiumEnd] = useState("west");
  const [selectedSeats, setSelectedSeats] = useState(["W-B3", "W-B4"]);
  const [ticketCount, setTicketCount] = useState(2);

  // Payment QR Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentRef, setPaymentRef] = useState("");
  const [isPaying, setIsPaying] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [query, setQuery] = useState({ q: "", venue: "", category: "", min_price: "", max_price: "" });
  const [eventForm, setEventForm] = useState(blankEvent);
  const [editingId, setEditingId] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});

  const authSlides = [
    "Reserve front-row seats for concerts, premieres, and stadium matches in seconds with instant digital confirmation.",
    "Real-time seat availability, transparent pricing, and effortless one-click cancellations whenever plans shift.",
    "First account in a fresh database automatically unlocks Admin Studio to launch and manage live events.",
  ];

  const notify = (text, type = "info") => {
    setMessage(text);
    setMessageType(type);
  };

  const loadEvents = async () => {
    try {
      const data = await api("/api/events");
      setEvents(data);
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const loadBookings = async () => {
    try {
      const data = await api("/api/bookings/me");
      setBookings(data);
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const loadProfile = async () => {
    try {
      const profile = await api("/api/auth/me");
      setUser(profile);
      await Promise.all([loadEvents(), loadBookings()]);
    } catch {
      clearToken();
      setUser(null);
    }
  };

  useEffect(() => {
    if (getToken()) {
      loadProfile();
    }
  }, []);

  const authenticate = async (e) => {
    e.preventDefault();
    const path = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
    try {
      const result = await api(path, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(result.access_token);
      await loadProfile();
      notify(authMode === "login" ? "Welcome back to Evently." : "Account created and signed in.");
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const logout = () => {
    clearToken();
    setUser(null);
    setEvents([]);
    setBookings([]);
    setSelectedEvent(null);
    setShowPaymentModal(false);
    setActiveTab("home");
    notify("Signed out.");
  };

  const searchEvents = async (e) => {
    e.preventDefault();
    try {
      const qs = buildQuery(query);
      const data = await api(`/api/events/search${qs}`);
      setEvents(data);
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const clearSearch = () => {
    setQuery({ q: "", venue: "", category: "", min_price: "", max_price: "" });
    loadEvents();
  };

  const getDefaultSeatsForEvent = (event, count, endId = "west") => {
    if (event.category?.toLowerCase() === "sports") {
      const endObj = STADIUM_ENDS.find((item) => item.id === endId) || STADIUM_ENDS[0];
      const p = endObj.prefix;
      const pool = [
        `${p}-B3`, `${p}-B4`, `${p}-B2`, `${p}-B5`,
        `${p}-A3`, `${p}-A4`, `${p}-C3`, `${p}-C4`,
        `${p}-C5`, `${p}-C6`, `${p}-A2`, `${p}-A5`,
      ];
      return pool.slice(0, count);
    }
    const pool = ["C4", "C5", "C3", "C6", "D4", "D5", "D3", "D6", "B4", "B5", "E4", "E5"];
    return pool.slice(0, count);
  };

  const openBookingStudio = (event) => {
    if (bookedEventIds.has(event.id)) {
      notify("You already have an active booking for this event. Cancel it in My Bookings to rebook.", "error");
      return;
    }
    const initialCount = Math.min(2, Math.max(1, event.seats_available));
    setSelectedEvent(event);
    setStadiumEnd("west");
    setTicketCount(initialCount);
    setSelectedSeats(getDefaultSeatsForEvent(event, initialCount, "west"));
    setShowPaymentModal(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const switchStadiumEnd = (endId) => {
    setStadiumEnd(endId);
    if (selectedEvent) {
      setSelectedSeats(getDefaultSeatsForEvent(selectedEvent, ticketCount, endId));
    }
  };

  const toggleSeat = (seatId) => {
    if (!selectedEvent) return;
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) {
        const next = prev.filter((s) => s !== seatId);
        setTicketCount(Math.max(1, next.length));
        return next;
      }
      if (prev.length >= selectedEvent.seats_available) {
        notify(`Only ${selectedEvent.seats_available} seats remain for this event.`, "error");
        return prev;
      }
      const next = [...prev, seatId];
      setTicketCount(next.length);
      return next;
    });
  };

  const updateTicketStepper = (nextCount) => {
    if (!selectedEvent) return;
    const clamped = Math.max(1, Math.min(selectedEvent.seats_available, nextCount));
    setTicketCount(clamped);
    setSelectedSeats(getDefaultSeatsForEvent(selectedEvent, clamped, stadiumEnd));
  };

  const openPaymentStep = () => {
    if (!selectedEvent) return;
    const tickets = Number(ticketCount);
    if (!Number.isInteger(tickets) || tickets < 1) {
      return notify("Select at least 1 ticket.", "error");
    }
    setPaymentRef(`UPI${Math.floor(100000 + Math.random() * 900000)}`);
    setShowPaymentModal(true);
  };

  const confirmBookingAfterPayment = async () => {
    if (!selectedEvent) return;
    const tickets = Number(ticketCount);
    setIsPaying(true);
    try {
      await api(`/api/events/${selectedEvent.id}/book`, {
        method: "POST",
        body: JSON.stringify({ tickets }),
      });
      setShowPaymentModal(false);
      notify(
        `Payment verified (${paymentRef || "UPI"})! Booking confirmed for ${tickets} ticket(s) to ${selectedEvent.name}.`
      );
      setSelectedEvent(null);
      setActiveTab("bookings");
      await Promise.all([loadEvents(), loadBookings()]);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setIsPaying(false);
    }
  };

  const cancelBooking = async (bookingId) => {
    try {
      await api(`/api/bookings/${bookingId}/cancel`, { method: "POST" });
      notify("Booking cancelled and seats returned to inventory.");
      await Promise.all([loadEvents(), loadBookings()]);
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const handleImageFileChange = async (field, file) => {
    if (!file) return;
    try {
      const maxWidth = field === "banner_image" ? 1600 : 900;
      const dataUrl = await compressImageToDataUrl(file, maxWidth, 0.82);
      setEventForm((prev) => ({ ...prev, [field]: dataUrl }));
      notify(`${field === "banner_image" ? "Booking banner" : "Cover poster"} ready.`);
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const submitEvent = async (e) => {
    e.preventDefault();
    const payload = {
      ...eventForm,
      starts_at: new Date(eventForm.starts_at).toISOString(),
      price: Number(eventForm.price),
      seats_available: Number(eventForm.seats_available),
      cover_image: eventForm.cover_image?.trim() || null,
      banner_image: eventForm.banner_image?.trim() || null,
    };
    try {
      await api(editingId ? `/api/events/${editingId}` : "/api/events", {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      notify(editingId ? "Event updated." : "New event published.");
      setEventForm(blankEvent);
      setEditingId(null);
      await loadEvents();
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const editEvent = (event) => {
    setEditingId(event.id);
    setEventForm({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: toLocalInput(event.starts_at),
      price: String(event.price),
      seats_available: String(event.seats_available),
      cover_image: event.cover_image || "",
      banner_image: event.banner_image || "",
    });
    setActiveTab("admin");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteEvent = async (id) => {
    if (!window.confirm("Delete this event and its booking history?")) return;
    try {
      await api(`/api/events/${id}`, { method: "DELETE" });
      notify("Event deleted.");
      await loadEvents();
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const addSeats = async (id) => {
    const seats = Number(seatInputs[id]);
    if (!Number.isInteger(seats) || seats < 1) {
      return notify("Enter a whole number of seats (1 or more).", "error");
    }
    try {
      await api(`/api/events/${id}/add-seats`, {
        method: "POST",
        body: JSON.stringify({ seats }),
      });
      setSeatInputs((prev) => ({ ...prev, [id]: "" }));
      notify(`Added ${seats} seats.`);
      await loadEvents();
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const featuredEvents = useMemo(() => events.slice(0, 5), [events]);
  const eventMap = useMemo(() => {
    const map = {};
    events.forEach((ev) => {
      map[ev.id] = ev;
    });
    return map;
  }, [events]);

  const bookedEventIds = useMemo(() => {
    const ids = new Set();
    bookings.forEach((b) => {
      if (b.status === "confirmed") {
        ids.add(b.event_id);
      }
    });
    return ids;
  }, [bookings]);

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0B0B0F] text-white font-['Plus_Jakarta_Sans'] flex items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 rounded-3xl bg-[#111116] border border-white/10 overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.85)]">
          <div className="p-8 sm:p-12 flex flex-col justify-center">
            <div className="mb-8 flex items-center gap-2">
              <span className="font-['Outfit'] text-2xl font-extrabold tracking-tight text-[#E53935]">
                EVENTLY
              </span>
              <span className="rounded-full bg-red-500/10 border border-red-500/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-red-400">
                Live Tickets
              </span>
            </div>

            <h1 className="font-['Outfit'] text-3xl font-bold text-[#E53935] text-center lg:text-left">
              {authMode === "login" ? "Sign In" : "Create Account"}
            </h1>
            <p className="mt-2 text-xs text-zinc-400 text-center lg:text-left">
              {authMode === "login"
                ? "Enter your credentials to access upcoming shows and bookings."
                : "Register now — the first user in a fresh database becomes Admin."}
            </p>

            {message && (
              <div
                role="status"
                className={`mt-5 flex items-center justify-between rounded-xl px-4 py-3 text-xs border ${
                  messageType === "error"
                    ? "bg-red-950/50 border-red-500/40 text-red-200"
                    : "bg-zinc-900 border-white/10 text-zinc-200"
                }`}
              >
                <span>{message}</span>
                <button onClick={() => setMessage("")} className="ml-3 text-zinc-400 hover:text-white">
                  ✕
                </button>
              </div>
            )}

            <form onSubmit={authenticate} className="mt-6 space-y-4">
              <div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-mail"
                  className="w-full rounded-xl bg-[#1C1C22] border border-white/10 px-4 py-3.5 text-sm text-white placeholder-zinc-500 focus:border-[#E53935] focus:outline-none transition"
                />
              </div>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 8 characters)"
                  className="w-full rounded-xl bg-[#1C1C22] border border-white/10 px-4 py-3.5 pr-11 text-sm text-white placeholder-zinc-500 focus:border-[#E53935] focus:outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#E53935] hover:text-red-400 text-xs font-medium"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#E53935] hover:bg-[#d32f2f] py-3.5 text-sm font-semibold text-white shadow-[0_10px_25px_rgba(229,57,53,0.35)] transition cursor-pointer"
              >
                {authMode === "login" ? "Sign in" : "Sign up"}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-zinc-400">
              {authMode === "login" ? "Don't have an account? " : "Already have an account? "}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === "login" ? "register" : "login");
                  setMessage("");
                }}
                className="font-semibold text-[#E53935] hover:underline cursor-pointer"
              >
                {authMode === "login" ? "SignUp" : "SignIn"}
              </button>
            </p>
          </div>

          <div className="hidden lg:flex flex-col justify-center items-center p-10 bg-gradient-to-br from-[#6D0D14] via-[#2B0609] to-[#09090C] relative">
            <div className="relative w-full max-w-sm rounded-2xl bg-white/[0.07] backdrop-blur-md border border-white/10 p-7 pt-12 text-zinc-200 shadow-2xl">
              <div className="absolute -top-8 left-6 h-16 w-16 rounded-full bg-[#16161D] border-2 border-[#E53935] flex items-center justify-center text-2xl shadow-lg">
                🎟️
              </div>
              <span className="absolute top-4 right-5 font-serif text-4xl text-white/20">”</span>
              <p className="text-sm leading-relaxed text-zinc-200">{authSlides[authSlide]}</p>
            </div>

            <div className="mt-6 flex items-center gap-2">
              {authSlides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAuthSlide(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    authSlide === idx ? "w-6 bg-[#E53935]" : "w-2 bg-white/30"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isSportsEvent = selectedEvent?.category?.toLowerCase() === "sports";
  const activeStadiumMeta = STADIUM_ENDS.find((item) => item.id === stadiumEnd) || STADIUM_ENDS[0];
  const payableAmount = selectedEvent ? Number((selectedEvent.price * ticketCount).toFixed(2)) : 0;
  const upiIntentUri = selectedEvent
    ? `upi://pay?pa=evently@upi&pn=Evently%20Live%20Tickets&tn=${encodeURIComponent(
        `${selectedEvent.code}-${ticketCount}TKT`
      )}&am=${payableAmount.toFixed(2)}&cu=INR`
    : "";

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-white font-['Plus_Jakarta_Sans'] flex flex-col">
      {/* Top Cinema Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0B0B0F]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-8 py-4">
          <button
            onClick={() => {
              setSelectedEvent(null);
              setShowPaymentModal(false);
              setActiveTab("home");
            }}
            className="font-['Outfit'] text-2xl font-extrabold tracking-tight text-[#E53935] cursor-pointer"
          >
            EVENTLY
          </button>

          <nav className="flex items-center gap-6 sm:gap-8 text-sm font-medium">
            {[
              { id: "home", label: "Home" },
              { id: "events", label: "Events" },
              { id: "bookings", label: `My Bookings (${bookings.length})` },
              ...(user.role === "admin" ? [{ id: "admin", label: "Admin Studio" }] : []),
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setSelectedEvent(null);
                  setShowPaymentModal(false);
                  setActiveTab(tab.id);
                }}
                className={`relative py-1 transition cursor-pointer ${
                  activeTab === tab.id && !selectedEvent
                    ? "text-white font-semibold"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {tab.label}
                {activeTab === tab.id && !selectedEvent && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#E53935]" />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 rounded-xl bg-[#16161D] border border-white/10 px-3 py-1.5 text-xs">
              <span className="text-zinc-300 max-w-[140px] truncate">{user.email}</span>
              <span className="rounded bg-[#E53935] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                {user.role}
              </span>
            </div>
            <button
              onClick={logout}
              className="rounded-xl bg-[#E53935]/15 hover:bg-[#E53935] border border-[#E53935]/40 px-3.5 py-2 text-xs font-semibold text-red-300 hover:text-white transition cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification Banner */}
      {message && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-8">
          <div
            role="status"
            className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs border ${
              messageType === "error"
                ? "bg-red-950/60 border-red-500/40 text-red-200"
                : "bg-[#16161D] border-red-500/30 text-zinc-100"
            }`}
          >
            <span>{message}</span>
            <button onClick={() => setMessage("")} className="ml-4 text-zinc-400 hover:text-white">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* SCAN & PAY DEMO QR MODAL */}
      {showPaymentModal && selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#13131A] border border-white/15 p-6 sm:p-8 shadow-[0_25px_80px_rgba(0,0,0,0.95)] space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded bg-red-500/15 border border-red-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-red-400">
                  Instant UPI Checkout · Demo
                </span>
                <h3 className="mt-1.5 font-['Outfit'] text-xl font-extrabold text-white">
                  Scan QR to Pay
                </h3>
                <p className="text-xs text-zinc-400">
                  {selectedEvent.name} · {ticketCount} {ticketCount === 1 ? "Ticket" : "Tickets"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="rounded-lg bg-white/5 hover:bg-white/15 px-2.5 py-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Dynamic Scannable QR Card */}
            <div className="rounded-2xl bg-[#0D0D12] border border-white/10 p-5 text-center space-y-4">
              <DemoPaymentQr payload={upiIntentUri} amount={payableAmount} />

              <div>
                <span className="block text-[11px] uppercase tracking-wider text-zinc-400">
                  Amount Payable
                </span>
                <strong className="font-['Outfit'] text-2xl font-extrabold text-white">
                  {formatMoney(payableAmount)}
                </strong>
                <span className="mt-1 block text-[11px] font-mono text-zinc-400">
                  UPI ID: evently@upi
                </span>
              </div>

              <div className="flex items-center justify-center gap-2 text-[10px] font-semibold text-zinc-400">
                <span className="rounded bg-white/5 border border-white/10 px-2.5 py-1">GPay</span>
                <span className="rounded bg-white/5 border border-white/10 px-2.5 py-1">PhonePe</span>
                <span className="rounded bg-white/5 border border-white/10 px-2.5 py-1">Paytm</span>
                <span className="rounded bg-white/5 border border-white/10 px-2.5 py-1">BHIM</span>
              </div>
            </div>

            {/* Optional UTR / Transaction Ref */}
            <label className="block text-xs text-zinc-400 space-y-1.5">
              <span>Transaction / Reference ID (Auto-filled for demo)</span>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="Enter 12-digit UTR or demo ref"
                className="w-full rounded-xl bg-[#1C1C25] border border-white/10 px-3.5 py-2.5 text-xs font-mono text-white focus:border-[#E53935] focus:outline-none"
              />
            </label>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                disabled={isPaying}
                onClick={() => setShowPaymentModal(false)}
                className="flex-1 rounded-xl bg-[#24242E] hover:bg-zinc-700 py-3 text-xs font-semibold text-zinc-200 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPaying}
                onClick={confirmBookingAfterPayment}
                className="flex-[1.6] rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-3 text-xs font-bold text-white shadow-[0_10px_25px_rgba(16,185,129,0.35)] transition cursor-pointer"
              >
                {isPaying ? "Confirming..." : "✓ I Have Paid · Book Ticket"}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-8 py-8">
        {/* TICKET BOOKING VIEW (Full-Width Banner -> Details + Separate Cover Poster -> Now Seating) */}
        {selectedEvent ? (
          <section className="space-y-8">
            <button
              onClick={() => setSelectedEvent(null)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white transition cursor-pointer"
            >
              ← Back to Events
            </button>

            {/* 1. WHOLE-SCREEN-WIDTH TOP BANNER (banner_image) */}
            <div className="relative h-52 sm:h-72 w-full overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-r from-[#4B0810] via-[#1C0B12] to-[#0E0E14] shadow-[0_20px_60px_rgba(0,0,0,0.75)]">
              {selectedEvent.banner_image ? (
                <>
                  <img
                    src={selectedEvent.banner_image}
                    alt={`${selectedEvent.name} banner`}
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0F] via-[#0B0B0F]/30 to-transparent" />
                </>
              ) : (
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(229,57,53,0.28),transparent_70%)]" />
              )}

              <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="inline-block rounded-md bg-[#E53935] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-white shadow">
                    {selectedEvent.category} · {selectedEvent.code}
                  </span>
                  <h2 className="mt-2 font-['Outfit'] text-2xl sm:text-4xl font-extrabold uppercase tracking-wide text-white drop-shadow">
                    {selectedEvent.name}
                  </h2>
                </div>
                <div className="rounded-xl bg-black/65 backdrop-blur-md border border-white/10 px-4 py-2 text-right">
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-400">Starting From</span>
                  <strong className="font-['Outfit'] text-lg font-extrabold text-[#E53935]">
                    {formatMoney(selectedEvent.price)}
                  </strong>
                </div>
              </div>
            </div>

            {/* 2. CURRENT SPORT/EVENT DETAILS (LEFT) + SEPARATE CHAMPIONSHIP NIGHT COVER POSTER (RIGHT) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center rounded-3xl bg-[#121218] border border-white/10 p-6 sm:p-8">
              <div className="lg:col-span-2 space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-md bg-[#E53935]/20 border border-[#E53935]/40 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-red-400">
                    Current Event Details
                  </span>
                  <span className="text-xs font-mono text-zinc-400">Code: {selectedEvent.code}</span>
                </div>

                <h1 className="font-['Outfit'] text-2xl sm:text-3xl font-extrabold text-white">
                  {selectedEvent.name}
                </h1>

                <p className="text-sm leading-relaxed text-zinc-400 max-w-2xl">
                  {isSportsEvent
                    ? `Matchday live at ${selectedEvent.venue}. Choose your preferred stadium end (West, South, North, or East) in the Now Seating bowl below and lock in your seats.`
                    : `Experience ${selectedEvent.name} live at ${selectedEvent.venue}. Select your preferred seats on the interactive floor map below or adjust your ticket quantity directly.`}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl bg-[#181820] border border-white/10 p-4 text-xs">
                  <div>
                    <span className="block text-zinc-500">Venue</span>
                    <strong className="mt-0.5 block text-sm text-white">{selectedEvent.venue}</strong>
                  </div>
                  <div>
                    <span className="block text-zinc-500">Date & Show Time</span>
                    <strong className="mt-0.5 block text-sm text-white">
                      {parseApiDate(selectedEvent.starts_at).toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-zinc-500">Availability</span>
                    <strong className="mt-0.5 block text-sm text-red-400">
                      {selectedEvent.seats_available} seats open
                    </strong>
                  </div>
                </div>
              </div>

              {/* Right-hand separate Cover Poster card (cover_image) */}
              <div className="max-w-[240px] mx-auto lg:ml-auto lg:mr-0 w-full">
                <PosterArtwork event={selectedEvent} />
              </div>
            </div>

            {/* 3. NOW SEATING SECTION */}
            <div className="rounded-3xl bg-[#121218] border border-white/10 p-6 sm:p-10">
              <div className="text-center mb-6">
                <span className="text-[11px] font-bold uppercase tracking-[0.35em] text-[#E53935]">
                  NOW SEATING
                </span>
                <h3 className="mt-1 font-['Outfit'] text-xl font-bold text-white">
                  {isSportsEvent ? `${activeStadiumMeta.subtitle} — Select Your Seats` : "Select Your Seats"}
                </h3>
              </div>

              {isSportsEvent ? (
                /* CRICKET GROUND: WEST / SOUTH / NORTH / EAST TABS + CURVED WEDGE BOWL OVER BOUNDARY ARC */
                <div className="space-y-8">
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {STADIUM_ENDS.map((end) => {
                      const active = stadiumEnd === end.id;
                      return (
                        <button
                          key={end.id}
                          type="button"
                          onClick={() => switchStadiumEnd(end.id)}
                          className={`rounded-xl px-6 py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                            active
                              ? "bg-[#E53935] text-white shadow-[0_0_20px_rgba(229,57,53,0.45)] border border-red-400"
                              : "bg-[#1B1B24] text-zinc-400 border border-white/10 hover:border-red-500/40 hover:text-white"
                          }`}
                        >
                          {end.label} End
                        </button>
                      );
                    })}
                  </div>

                  <div className="mx-auto max-w-3xl rounded-3xl bg-[#0E0E14] border border-white/10 px-4 py-8 sm:px-8">
                    <div className="text-center text-[10px] font-bold uppercase tracking-[0.3em] text-zinc-500 mb-5">
                      UPPER GALLERY · {activeStadiumMeta.label.toUpperCase()} STAND
                    </div>

                    <div className="flex flex-col items-center gap-3 overflow-x-auto pb-2">
                      {[
                        { tier: "C", label: "Upper", count: 10 },
                        { tier: "B", label: "Mid", count: 8 },
                        { tier: "A", label: "Lower", count: 6 },
                      ].map((rowCfg) => (
                        <div key={rowCfg.tier} className="flex items-center gap-2">
                          <span className="w-12 text-right text-[10px] font-mono text-zinc-500">
                            {rowCfg.label}
                          </span>
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            {Array.from({ length: rowCfg.count }, (_, i) => {
                              const seatNum = i + 1;
                              const seatId = `${activeStadiumMeta.prefix}-${rowCfg.tier}${seatNum}`;
                              const isSelected = selectedSeats.includes(seatId);
                              return (
                                <button
                                  key={seatId}
                                  type="button"
                                  onClick={() => toggleSeat(seatId)}
                                  title={`${activeStadiumMeta.label} Stand · Seat ${seatId}`}
                                  className={`h-8 w-9 sm:w-10 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                                    seatNum === Math.floor(rowCfg.count / 2) ? "mr-2.5" : ""
                                  } ${
                                    isSelected
                                      ? "bg-[#E53935] text-white shadow-[0_0_15px_rgba(229,57,53,0.65)] border border-red-400 scale-105"
                                      : "bg-[#1B1B24] text-zinc-400 border border-white/15 hover:border-red-500/50 hover:text-white"
                                  }`}
                                >
                                  {rowCfg.tier}{seatNum}
                                </button>
                              );
                            })}
                          </div>
                          <span className="w-12 text-left text-[10px] font-mono text-zinc-500">
                            {activeStadiumMeta.prefix}-{rowCfg.tier}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mx-auto mt-8 max-w-xl text-center">
                      <div className="h-12 w-full rounded-b-[100%] border-b-2 border-emerald-400/70 bg-gradient-to-b from-transparent to-emerald-500/10 shadow-[0_12px_30px_rgba(16,185,129,0.2)] flex items-end justify-center pb-2">
                        <span className="text-[10px] font-bold uppercase tracking-[0.35em] text-emerald-300/80">
                          BOUNDARY ROPE · CRICKET GROUND
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* CINEMA / CONCERT STAGE ARC + ROWS */
                <div>
                  <div className="mx-auto max-w-2xl text-center">
                    <div className="h-3 w-full rounded-t-full border-t-2 border-[#E53935] shadow-[0_-10px_30px_rgba(229,57,53,0.65)]" />
                    <span className="mt-2 inline-block text-[11px] font-bold uppercase tracking-[0.4em] text-zinc-500">
                      STAGE / SCREEN
                    </span>
                  </div>

                  <div className="mt-10 flex flex-col items-center gap-2.5 overflow-x-auto pb-2">
                    {["A", "B", "C", "D", "E"].map((row) => (
                      <div key={row} className="flex items-center gap-2">
                        <span className="w-5 text-xs font-mono text-zinc-500">{row}</span>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => {
                          const seatId = `${row}${num}`;
                          const isSelected = selectedSeats.includes(seatId);
                          return (
                            <button
                              key={seatId}
                              type="button"
                              onClick={() => toggleSeat(seatId)}
                              className={`h-8 w-8 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                                num === 4 ? "mr-4" : ""
                              } ${
                                isSelected
                                  ? "bg-[#E53935] text-white shadow-[0_0_15px_rgba(229,57,53,0.6)] border border-red-400"
                                  : "bg-[#1B1B23] text-zinc-400 border border-white/15 hover:border-red-500/50"
                              }`}
                            >
                              {seatId}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Legend + Ticket Quantity Stepper */}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-zinc-400">
                <span className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded border border-white/20 bg-[#1B1B23]" /> Available
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded bg-[#E53935]" /> Selected ({selectedSeats.length})
                </span>
                <div className="flex items-center gap-2 rounded-xl bg-[#1B1B23] border border-white/10 px-3 py-1.5">
                  <span>Tickets:</span>
                  <button
                    type="button"
                    onClick={() => updateTicketStepper(ticketCount - 1)}
                    className="h-6 w-6 rounded bg-white/10 text-white hover:bg-[#E53935]"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-bold text-white">{ticketCount}</span>
                  <button
                    type="button"
                    onClick={() => updateTicketStepper(ticketCount + 1)}
                    className="h-6 w-6 rounded bg-white/10 text-white hover:bg-[#E53935]"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Total Price Box + Discard / Proceed to Pay */}
              <div className="mt-8 flex flex-col items-center gap-5">
                <div className="rounded-2xl bg-[#1B1B23] border border-white/10 px-10 py-4 text-center">
                  <span className="block text-[11px] uppercase tracking-wider text-zinc-400">
                    Total Price ({ticketCount} {ticketCount === 1 ? "Ticket" : "Tickets"})
                  </span>
                  <strong className="mt-1 block font-['Outfit'] text-2xl font-extrabold text-white">
                    {formatMoney(payableAmount)}
                  </strong>
                  {selectedSeats.length > 0 && (
                    <span className="mt-1 block text-[11px] font-mono text-red-400">
                      Seats: {selectedSeats.join(", ")}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(null)}
                    className="rounded-xl bg-[#24242E] hover:bg-zinc-700 px-7 py-3 text-xs font-semibold text-zinc-200 transition cursor-pointer"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={openPaymentStep}
                    className="rounded-xl bg-[#E53935] hover:bg-[#d32f2f] px-8 py-3 text-xs font-semibold text-white shadow-[0_10px_25px_rgba(229,57,53,0.4)] transition cursor-pointer"
                  >
                    Proceed to Pay · {formatMoney(payableAmount)}
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : activeTab === "admin" && user.role === "admin" ? (
          /* ADMIN STUDIO VIEW WITH SEPARATE COVER POSTER & BOOKING BANNER UPLOADERS */
          <section className="space-y-8">
            <div className="rounded-3xl bg-[#14141B] border border-white/10 p-6 sm:p-8">
              <div className="mb-6">
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E53935]">
                  ADMIN STUDIO
                </span>
                <h2 className="mt-1 font-['Outfit'] text-2xl font-bold">
                  {editingId ? "Edit Event Details & Photos" : "Launch a New Event"}
                </h2>
              </div>

              <form onSubmit={submitEvent} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <label className="text-xs text-zinc-400 space-y-1.5">
                    <span>Event Code</span>
                    <input
                      required
                      value={eventForm.code}
                      onChange={(e) => setEventForm({ ...eventForm, code: e.target.value })}
                      placeholder="EVT-101"
                      className="w-full rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E53935] focus:outline-none"
                    />
                  </label>

                  <label className="text-xs text-zinc-400 space-y-1.5">
                    <span>Event Title</span>
                    <input
                      required
                      value={eventForm.name}
                      onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                      placeholder="IPL: GT vs LSG"
                      className="w-full rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E53935] focus:outline-none"
                    />
                  </label>

                  <label className="text-xs text-zinc-400 space-y-1.5">
                    <span>Venue</span>
                    <input
                      required
                      value={eventForm.venue}
                      onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                      placeholder="Narendra Modi Stadium"
                      className="w-full rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E53935] focus:outline-none"
                    />
                  </label>

                  <label className="text-xs text-zinc-400 space-y-1.5">
                    <span>Category</span>
                    <select
                      value={eventForm.category}
                      onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                      className="w-full rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E53935] focus:outline-none"
                    >
                      <option value="concert">Concert</option>
                      <option value="sports">Sports (Cricket Ground)</option>
                      <option value="conference">Conference</option>
                      <option value="theatre">Theatre</option>
                      <option value="other">Other</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400 space-y-1.5">
                    <span>Starts At</span>
                    <input
                      type="datetime-local"
                      required
                      value={eventForm.starts_at}
                      onChange={(e) => setEventForm({ ...eventForm, starts_at: e.target.value })}
                      className="w-full rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E53935] focus:outline-none"
                    />
                  </label>

                  <label className="text-xs text-zinc-400 space-y-1.5">
                    <span>Ticket Price (₹)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={eventForm.price}
                      onChange={(e) => setEventForm({ ...eventForm, price: e.target.value })}
                      className="w-full rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E53935] focus:outline-none"
                    />
                  </label>

                  <label className="text-xs text-zinc-400 space-y-1.5">
                    <span>Available Seats</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={eventForm.seats_available}
                      onChange={(e) => setEventForm({ ...eventForm, seats_available: e.target.value })}
                      className="w-full rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E53935] focus:outline-none"
                    />
                  </label>
                </div>

                {/* TWO SEPARATE PHOTO SLOTS: Cover Poster vs. Full-Width Booking Banner */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-white/10 pt-5">
                  <div className="rounded-2xl bg-[#191922] border border-white/10 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-white block">
                          1. Cover Poster Photo (Vertical Card)
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          Shown on homepage cards & right side of booking details
                        </span>
                      </div>
                      {eventForm.cover_image && (
                        <button
                          type="button"
                          onClick={() => setEventForm({ ...eventForm, cover_image: "" })}
                          className="text-[11px] text-red-400 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={eventForm.cover_image}
                        onChange={(e) => setEventForm({ ...eventForm, cover_image: e.target.value })}
                        placeholder="Paste poster image URL or upload file..."
                        className="flex-1 rounded-xl bg-[#121218] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E53935] focus:outline-none"
                      />
                      <label className="inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer shrink-0">
                        Upload Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleImageFileChange("cover_image", e.target.files?.[0])}
                        />
                      </label>
                    </div>

                    {eventForm.cover_image && (
                      <img
                        src={eventForm.cover_image}
                        alt="Cover preview"
                        className="h-32 w-24 rounded-xl object-cover border border-white/15"
                      />
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#191922] border border-white/10 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-white block">
                          2. Booking Page Top Banner (Wide)
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          Full-width banner displayed across the top of ticket booking
                        </span>
                      </div>
                      {eventForm.banner_image && (
                        <button
                          type="button"
                          onClick={() => setEventForm({ ...eventForm, banner_image: "" })}
                          className="text-[11px] text-red-400 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={eventForm.banner_image}
                        onChange={(e) => setEventForm({ ...eventForm, banner_image: e.target.value })}
                        placeholder="Paste wide banner URL or upload file..."
                        className="flex-1 rounded-xl bg-[#121218] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E53935] focus:outline-none"
                      />
                      <label className="inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer shrink-0">
                        Upload Banner
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleImageFileChange("banner_image", e.target.files?.[0])}
                        />
                      </label>
                    </div>

                    {eventForm.banner_image && (
                      <img
                        src={eventForm.banner_image}
                        alt="Banner preview"
                        className="h-24 w-full rounded-xl object-cover border border-white/15"
                      />
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#E53935] hover:bg-[#d32f2f] px-8 py-3 text-xs font-semibold text-white shadow-[0_10px_25px_rgba(229,57,53,0.35)] transition cursor-pointer"
                  >
                    {editingId ? "Save Changes" : "Publish Event"}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEventForm(blankEvent);
                      }}
                      className="rounded-xl bg-zinc-800 px-5 py-3 text-xs text-zinc-300 hover:text-white"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Manage Existing Events */}
            <div className="space-y-4">
              <h3 className="font-['Outfit'] text-xl font-bold">Manage Inventory ({events.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl bg-[#14141B] border border-white/10 p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {ev.cover_image && (
                          <img
                            src={ev.cover_image}
                            alt={ev.name}
                            className="h-14 w-11 rounded-lg object-cover border border-white/10 shrink-0"
                          />
                        )}
                        <div>
                          <span className="text-[11px] font-mono text-red-400">
                            {ev.code} · {ev.category}
                          </span>
                          <h4 className="font-['Outfit'] text-lg font-bold text-white">{ev.name}</h4>
                          <p className="text-xs text-zinc-400">
                            {ev.venue} · {parseApiDate(ev.starts_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <strong className="text-sm text-white">{formatMoney(ev.price)}</strong>
                        <span className="block text-xs text-red-400">{ev.seats_available} seats</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                      <button
                        onClick={() => editEvent(ev)}
                        className="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        Edit / Photos
                      </button>
                      <button
                        onClick={() => deleteEvent(ev.id)}
                        className="rounded-lg bg-red-500/15 hover:bg-[#E53935] px-3 py-1.5 text-xs font-medium text-red-300 hover:text-white"
                      >
                        Delete
                      </button>
                      <div className="ml-auto flex items-center gap-1.5">
                        <input
                          type="number"
                          min="1"
                          placeholder="+Seats"
                          value={seatInputs[ev.id] || ""}
                          onChange={(e) => setSeatInputs({ ...seatInputs, [ev.id]: e.target.value })}
                          className="w-20 rounded-lg bg-[#1D1D26] border border-white/10 px-2.5 py-1.5 text-xs text-white"
                        />
                        <button
                          onClick={() => addSeats(ev.id)}
                          className="rounded-lg bg-[#E53935] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : activeTab === "bookings" ? (
          /* MY BOOKINGS VIEW */
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E53935]">
                  TICKET WALLET
                </span>
                <h2 className="mt-1 font-['Outfit'] text-2xl font-bold">My Bookings</h2>
              </div>
              <button
                onClick={loadBookings}
                className="rounded-xl bg-[#16161D] border border-white/10 hover:border-red-500/40 px-4 py-2 text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Refresh
              </button>
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-3xl bg-[#14141B] border border-white/10 p-12 text-center">
                <p className="text-sm text-zinc-400">You haven't booked any tickets yet.</p>
                <button
                  onClick={() => setActiveTab("home")}
                  className="mt-4 rounded-xl bg-[#E53935] px-6 py-2.5 text-xs font-semibold text-white"
                >
                  Explore Events
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bookings.map((booking) => {
                  const ev = booking.event || eventMap[booking.event_id];
                  return (
                    <article
                      key={booking.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl bg-[#14141B] border border-white/10 p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-[11px] font-mono text-zinc-400">
                            Booking #{booking.id} · {parseApiDate(booking.booked_at).toLocaleString()}
                          </span>
                          <h3 className="mt-1 font-['Outfit'] text-lg font-bold text-white">
                            {ev ? ev.name : `Event #${booking.event_id}`}
                          </h3>
                          <p className="text-xs text-zinc-400">
                            {ev ? `${ev.venue} · ` : ""}
                            {booking.tickets} {booking.tickets === 1 ? "Ticket" : "Tickets"} ·{" "}
                            <strong className="text-white">{formatMoney(booking.total_price)}</strong>
                          </p>
                        </div>

                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                            booking.status === "confirmed"
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              : "bg-red-500/15 text-red-400 border border-red-500/30"
                          }`}
                        >
                          {booking.status}
                        </span>
                      </div>

                      {booking.status === "confirmed" && (
                        <div className="flex justify-end border-t border-white/10 pt-3">
                          <button
                            onClick={() => cancelBooking(booking.id)}
                            className="rounded-xl bg-red-500/15 hover:bg-[#E53935] border border-red-500/30 px-4 py-2 text-xs font-semibold text-red-300 hover:text-white transition cursor-pointer"
                          >
                            Cancel Booking
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* HOME & EVENTS DISCOVERY VIEW */
          <div className="space-y-10">
            {activeTab === "home" && featuredEvents.length > 0 && (
              <section className="relative py-2">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setCarouselIdx((i) => (i - 1 + featuredEvents.length) % featuredEvents.length)
                    }
                    aria-label="Previous featured event"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#16161D] border border-white/10 text-[#E53935] hover:bg-[#E53935] hover:text-white transition cursor-pointer"
                  >
                    ‹
                  </button>

                  <div className="grid flex-1 grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4 items-center">
                    {featuredEvents.map((ev, idx) => {
                      const isCenter = idx === carouselIdx % featuredEvents.length;
                      return (
                        <div
                          key={ev.id}
                          onClick={() => openBookingStudio(ev)}
                          className={`group cursor-pointer transition-all duration-300 ${
                            isCenter
                              ? "scale-105 ring-2 ring-[#E53935] rounded-2xl shadow-[0_20px_50px_rgba(229,57,53,0.3)]"
                              : "opacity-80 hover:opacity-100 hidden sm:block"
                          }`}
                        >
                          <PosterArtwork event={ev} />
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCarouselIdx((i) => (i + 1) % featuredEvents.length)}
                    aria-label="Next featured event"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#16161D] border border-white/10 text-[#E53935] hover:bg-[#E53935] hover:text-white transition cursor-pointer"
                  >
                    ›
                  </button>
                </div>
              </section>
            )}

            {/* Search & Filter Bar */}
            <form
              onSubmit={searchEvents}
              className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#14141B] border border-white/10 p-3"
            >
              <input
                placeholder="Search event name or code..."
                value={query.q}
                onChange={(e) => setQuery({ ...query, q: e.target.value })}
                className="min-w-[180px] flex-1 rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#E53935] focus:outline-none"
              />
              <input
                placeholder="Venue"
                value={query.venue}
                onChange={(e) => setQuery({ ...query, venue: e.target.value })}
                className="w-36 rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#E53935] focus:outline-none"
              />
              <select
                value={query.category}
                onChange={(e) => setQuery({ ...query, category: e.target.value })}
                className="rounded-xl bg-[#1D1D26] border border-white/10 px-3.5 py-2.5 text-xs text-zinc-200 focus:border-[#E53935] focus:outline-none"
              >
                <option value="">All Categories</option>
                <option value="concert">Concert</option>
                <option value="sports">Sports</option>
                <option value="conference">Conference</option>
                <option value="theatre">Theatre</option>
                <option value="other">Other</option>
              </select>
              <input
                type="number"
                min="0"
                placeholder="Min ₹"
                value={query.min_price}
                onChange={(e) => setQuery({ ...query, min_price: e.target.value })}
                className="w-24 rounded-xl bg-[#1D1D26] border border-white/10 px-3 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#E53935] focus:outline-none"
              />
              <input
                type="number"
                min="0"
                placeholder="Max ₹"
                value={query.max_price}
                onChange={(e) => setQuery({ ...query, max_price: e.target.value })}
                className="w-24 rounded-xl bg-[#1D1D26] border border-white/10 px-3 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#E53935] focus:outline-none"
              />

              <button
                type="submit"
                className="rounded-xl bg-[#E53935] hover:bg-[#d32f2f] px-5 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={clearSearch}
                className="rounded-xl bg-white/5 hover:bg-white/10 px-4 py-2.5 text-xs text-zinc-300 cursor-pointer"
              >
                Reset
              </button>

              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  className={`rounded-lg px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-[#E53935] text-white"
                      : "bg-[#1D1D26] text-zinc-400 hover:text-white"
                  }`}
                >
                  ⊞
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                  className={`rounded-lg px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                    viewMode === "list"
                      ? "bg-[#E53935] text-white"
                      : "bg-[#1D1D26] text-zinc-400 hover:text-white"
                  }`}
                >
                  ☰
                </button>
              </div>
            </form>

            {/* Upcoming Events Grid / List */}
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-['Outfit'] text-2xl font-bold text-white">Upcoming</h2>
                <span className="text-xs text-zinc-400">{events.length} events available</span>
              </div>

              {events.length === 0 ? (
                <div className="rounded-3xl bg-[#14141B] border border-white/10 p-12 text-center space-y-3">
                  <p className="text-sm text-zinc-400">No events match your filters right now.</p>
                  {user.role === "admin" && (
                    <button
                      onClick={() => setActiveTab("admin")}
                      className="rounded-xl bg-[#E53935] px-5 py-2.5 text-xs font-semibold text-white"
                    >
                      + Create First Event in Admin Studio
                    </button>
                  )}
                </div>
              ) : (
                <div
                  className={
                    viewMode === "grid"
                      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
                      : "space-y-4"
                  }
                >
                  {events.map((event) => {
                    const started = parseApiDate(event.starts_at) <= new Date();
                    const soldOut = event.seats_available < 1;
                    const eventDate = parseApiDate(event.starts_at);

                    return (
                      <article
                        key={event.id}
                        className={`group rounded-2xl bg-[#14141B] border border-white/10 hover:border-[#E53935]/50 p-3.5 transition ${
                          viewMode === "list" ? "flex flex-col sm:flex-row items-center gap-5" : ""
                        }`}
                      >
                        <div className={viewMode === "list" ? "w-full sm:w-44 shrink-0" : ""}>
                          <PosterArtwork event={event} compact={viewMode === "list"} />
                        </div>

                        <div className="mt-3.5 flex flex-1 flex-col justify-between space-y-3 w-full">
                          <div className="flex items-start gap-3">
                            <div className="rounded-lg bg-[#1D1D26] border border-white/10 px-2.5 py-1 text-center shrink-0">
                              <span className="block font-['Outfit'] text-sm font-extrabold text-[#E53935]">
                                {eventDate.getDate()}
                              </span>
                              <span className="block text-[9px] font-bold uppercase text-zinc-400">
                                {eventDate.toLocaleString("en-US", { month: "short" })}
                              </span>
                            </div>

                            <div className="min-w-0 flex-1">
                              <h3 className="truncate font-['Outfit'] text-base font-bold text-white group-hover:text-red-400 transition">
                                {event.name}
                              </h3>
                              <p className="truncate text-xs text-zinc-400">{event.venue}</p>
                              <p className="mt-0.5 text-[11px] font-semibold text-zinc-300">
                                {formatMoney(event.price)} Onwards
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              disabled={started || soldOut}
                              onClick={() => openBookingStudio(event)}
                              className="w-full rounded-xl bg-[#E53935] hover:bg-[#d32f2f] disabled:bg-zinc-800 disabled:text-zinc-500 py-2.5 text-xs font-semibold text-white transition cursor-pointer disabled:cursor-not-allowed"
                            >
                              {started ? "Started" : soldOut ? "Sold Out" : "Select Seats & Book"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}{events.map((event) => {
                    const started = parseApiDate(event.starts_at) <= new Date();
                    const soldOut = event.seats_available < 1;
                    const alreadyBooked = bookedEventIds.has(event.id);
                    const eventDate = parseApiDate(event.starts_at);

                    return (
                      <article
                        key={event.id}
                        className={`group rounded-2xl bg-[#14141B] border border-white/10 hover:border-[#E53935]/50 p-3.5 transition ${
                          viewMode === "list" ? "flex flex-col sm:flex-row items-center gap-5" : ""
                        }`}
                      >
                        <div className={viewMode === "list" ? "w-full sm:w-44 shrink-0" : ""}>
                          <PosterArtwork event={event} compact={viewMode === "list"} />
                        </div>

                        <div className="mt-3.5 flex flex-1 flex-col justify-between space-y-3 w-full">
                          <div className="flex items-start gap-3">
                            <div className="rounded-lg bg-[#1D1D26] border border-white/10 px-2.5 py-1 text-center shrink-0">
                              <span className="block font-['Outfit'] text-sm font-extrabold text-[#E53935]">
                                {eventDate.getDate()}
                              </span>
                              <span className="block text-[9px] font-bold uppercase text-zinc-400">
                                {eventDate.toLocaleString("en-US", { month: "short" })}
                              </span>
                            </div>

                            <div className="min-w-0 flex-1">
                              <h3 className="truncate font-['Outfit'] text-base font-bold text-white group-hover:text-red-400 transition">
                                {event.name}
                              </h3>
                              <p className="truncate text-xs text-zinc-400">{event.venue}</p>
                              <p className="mt-0.5 text-[11px] font-semibold text-zinc-300">
                                {formatMoney(event.price)} Onwards
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              disabled={started || soldOut || alreadyBooked}
                              onClick={() => openBookingStudio(event)}
                              className="w-full rounded-xl bg-[#E53935] hover:bg-[#d32f2f] disabled:bg-zinc-800 disabled:text-zinc-500 py-2.5 text-xs font-semibold text-white transition cursor-pointer disabled:cursor-not-allowed"
                            >
                              {started
                                ? "Started"
                                : alreadyBooked
                                ? "Already Booked"
                                : soldOut
                                ? "Sold Out"
                                : "Select Seats & Book"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Dark Crimson Wave Footer */}
      <footer className="mt-16 border-t border-red-500/20 bg-gradient-to-t from-[#2A060A] to-[#0B0B0F]">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-8 py-8 text-xs text-zinc-400">
          <div>
            <span className="font-['Outfit'] text-lg font-extrabold text-[#E53935]">EVENTLY</span>
            <p className="mt-1 text-zinc-500">Cinema, concerts, and live event ticketing platform.</p>
          </div>
          <div className="flex items-center gap-6">
            <button onClick={() => setActiveTab("home")} className="hover:text-white">
              Home
            </button>
            <button onClick={() => setActiveTab("events")} className="hover:text-white">
              Events
            </button>
            <button onClick={() => setActiveTab("bookings")} className="hover:text-white">
              My Bookings
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}