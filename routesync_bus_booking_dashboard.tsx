import React, { useState, useMemo } from 'react';
import {
  Bus, ShieldCheck, Ticket, Users, IndianRupee, Clock, MapPin,
  Search, CheckCircle2, AlertCircle, Wifi, WifiOff, RefreshCw,
  ChevronRight, Eye, Sliders, X, QrCode, UserCheck, UserX,
  TrendingUp, Building2, Navigation, Smartphone, Check, Ban,
  ArrowRight, CreditCard, Banknote, Sparkles, Activity
} from 'lucide-react';

// --- INITIAL MOCK DATA ---
const INITIAL_STOPS = [
  'Haldia Township', 'Ranichak', 'Sutahata', 'Mahishadal',
  'Mecheda', 'Kolaghat', 'Bagnan', 'Howrah', 'Esplanade (Kolkata)'
];

const generateInitialSeats = (occupiedCount = 26) => {
  const rows = 9;
  const cols = ['A', 'B', 'C', 'D']; // 2x2 Layout (36 passenger seats)
  const seats = [];
  const sampleNames = [
    { name: 'Arindam Jana', gender: 'M', pnr: 'RS8921', phone: '+91 98301 44120', from: 'Haldia Township', to: 'Esplanade (Kolkata)', fare: 240, status: 'boarded' },
    { name: 'Sutapa Maity', gender: 'F', pnr: 'RS8924', phone: '+91 94342 88219', from: 'Haldia Township', to: 'Howrah', fare: 220, status: 'booked_female' },
    { name: 'Debashis Roy', gender: 'M', pnr: 'RS8930', phone: '+91 97321 11904', from: 'Sutahata', to: 'Esplanade (Kolkata)', fare: 210, status: 'booked_male' },
    { name: 'Priyanka Das', gender: 'F', pnr: 'RS8935', phone: '+91 89102 33411', from: 'Mahishadal', to: 'Esplanade (Kolkata)', fare: 190, status: 'boarded' },
    { name: 'Subrata Samanta', gender: 'M', pnr: 'RS8941', phone: '+91 90071 55210', from: 'Haldia Township', to: 'Kolaghat', fare: 120, status: 'booked_male' },
    { name: 'Ananya Sen', gender: 'F', pnr: 'RS8948', phone: '+91 98365 77122', from: 'Mecheda', to: 'Esplanade (Kolkata)', fare: 150, status: 'booked_female' },
  ];

  let count = 0;
  for (let r = 1; r <= rows; r++) {
    for (let c = 0; c < cols.length; c++) {
      const seatNo = `${r}${cols[c]}`;
      count++;
      if (count <= occupiedCount) {
        const template = sampleNames[count % sampleNames.length];
        let status = template.status;
        if (count === 4 || count === 15) status = 'reserved';
        seats.push({
          id: seatNo,
          row: r,
          col: cols[c],
          status,
          passenger: status === 'reserved'
            ? { name: 'Quota / Emergency Block', gender: '-', pnr: 'BLK-01', phone: 'Control Room', from: 'Haldia Township', to: 'Esplanade (Kolkata)', fare: 0 }
            : { ...template, pnr: `RS${8910 + count}` }
        });
      } else {
        seats.push({
          id: seatNo,
          row: r,
          col: cols[c],
          status: 'available',
          passenger: null
        });
      }
    }
  }
  return seats;
};

const INITIAL_TRIPS = [
  {
    id: 'TRP-401',
    route: 'Haldia → Esplanade (Kolkata)',
    busNumber: 'WB-29B-4821',
    busType: 'Volvo AC Semi-Sleeper',
    driver: 'Tapas Bera',
    conductor: 'Sanjay Mondal',
    departure: '06:30 AM',
    currentStop: 'Mahishadal (NH-116)',
    nextStop: 'Mecheda',
    eta: '18 mins',
    status: 'In Transit',
    baseFare: 240,
    totalSeats: 36,
    onTime: true,
    seats: generateInitialSeats(26),
    onlineRevenue: 4320,
    cashRevenue: 960,
    upiRevenue: 720,
  },
  {
    id: 'TRP-402',
    route: 'Kolkata → Digha (Express)',
    busNumber: 'WB-11C-9012',
    busType: 'BharatBenz AC Seater',
    driver: 'Raju Halder',
    conductor: 'Biplab Kar',
    departure: '07:15 AM',
    currentStop: 'Kolaghat Plaza',
    nextStop: 'Nandakumar',
    eta: '25 mins',
    status: 'In Transit',
    baseFare: 320,
    totalSeats: 36,
    onTime: true,
    seats: generateInitialSeats(31),
    onlineRevenue: 7680,
    cashRevenue: 1280,
    upiRevenue: 960,
  },
  {
    id: 'TRP-403',
    route: 'Tamluk → Esplanade (Kolkata)',
    busNumber: 'WB-29A-7734',
    busType: 'Non-AC Deluxe 2x2',
    driver: 'Goutam Patra',
    conductor: 'Manoj Giri',
    departure: '08:00 AM',
    currentStop: 'Bagnan Station Rd',
    nextStop: 'Dhulagarh',
    eta: '12 mins',
    status: 'Delayed 8m',
    baseFare: 180,
    totalSeats: 36,
    onTime: false,
    seats: generateInitialSeats(22),
    onlineRevenue: 2700,
    cashRevenue: 900,
    upiRevenue: 360,
  },
  {
    id: 'TRP-404',
    route: 'Haldia → Howrah Station',
    busNumber: 'WB-29B-6190',
    busType: 'AC Executive',
    driver: 'Suman Manna',
    conductor: 'Pradip Das',
    departure: '09:30 AM',
    currentStop: 'Sutahata More',
    nextStop: 'Mahishadal',
    eta: '09 mins',
    status: 'In Transit',
    baseFare: 220,
    totalSeats: 36,
    onTime: true,
    seats: generateInitialSeats(19),
    onlineRevenue: 3080,
    cashRevenue: 660,
    upiRevenue: 440,
  }
];

const INITIAL_ROUTES = [
  { id: 'RT-101', name: 'Haldia ↔ Esplanade (Kolkata)', district: 'Purba Medinipur - Kolkata', stops: 9, schedules: 14, baseFare: 240, active: true },
  { id: 'RT-102', name: 'Kolkata ↔ Digha Coastal Exp', district: 'Kolkata - Purba Medinipur', stops: 11, schedules: 22, baseFare: 320, active: true },
  { id: 'RT-103', name: 'Tamluk ↔ Esplanade Direct', district: 'Purba Medinipur - Kolkata', stops: 7, schedules: 10, baseFare: 180, active: true },
  { id: 'RT-104', name: 'Haldia ↔ Howrah Fast', district: 'Purba Medinipur - Howrah', stops: 8, schedules: 12, baseFare: 220, active: true },
  { id: 'RT-105', name: 'Contai ↔ Salt Lake IT Hub', district: 'Purba Medinipur - North 24 Pgs', stops: 10, schedules: 6, baseFare: 290, active: false },
];

const INITIAL_OPERATORS = [
  { id: 'OP-01', name: 'Bengal Coastal Travels', buses: 18, status: 'Verified', payoutBalance: 148500, commissionRate: '8%' },
  { id: 'OP-02', name: 'Haldia Express Paribahan', buses: 12, status: 'Verified', payoutBalance: 94200, commissionRate: '8%' },
  { id: 'OP-03', name: 'Tamralipta Roadways', buses: 9, status: 'Pending KYC', payoutBalance: 41800, commissionRate: '10%' },
  { id: 'OP-04', name: 'Digha Queen Logistics', buses: 15, status: 'Verified', payoutBalance: 112400, commissionRate: '7.5%' },
];

const INITIAL_AUDIT_LOGS = [
  { id: 1, time: '2 mins ago', type: 'sync', text: 'Offline ticket batch (4 tickets) synced from WB-29B-4821 near Mahishadal.' },
  { id: 2, time: '14 mins ago', type: 'finance', text: 'Auto-settlement batch #ST-904 disbursed ₹82,400 to Bengal Coastal Travels.' },
  { id: 3, time: '38 mins ago', type: 'rule', text: 'Weekend surge cap (1.15x) activated on Kolkata ↔ Digha Coastal Exp.' },
  { id: 4, time: '1 hr ago', type: 'refund', text: 'Instant UPI refund of ₹240 processed for PNR #RS8810 (Cancelled > 4h prior).' },
];

// --- HELPER: SEAT STYLING ---
const getSeatVisual = (status) => {
  switch (status) {
    case 'available':
      return {
        bg: 'bg-white hover:bg-emerald-50 border-slate-300 text-slate-700',
        badge: 'bg-slate-200 text-slate-700',
        label: 'Available'
      };
    case 'booked_male':
      return {
        bg: 'bg-blue-100 border-blue-400 text-blue-900',
        badge: 'bg-blue-500 text-white',
        label: 'Booked (Male)'
      };
    case 'booked_female':
      return {
        bg: 'bg-pink-100 border-pink-400 text-pink-900',
        badge: 'bg-pink-500 text-white',
        label: 'Booked (Female)'
      };
    case 'boarded':
      return {
        bg: 'bg-emerald-500 border-emerald-600 text-white shadow-sm',
        badge: 'bg-emerald-700 text-white',
        label: 'Boarded'
      };
    case 'reserved':
      return {
        bg: 'bg-amber-100 border-amber-400 text-amber-900',
        badge: 'bg-amber-500 text-white',
        label: 'Reserved / Blocked'
      };
    default:
      return {
        bg: 'bg-slate-100 border-slate-300 text-slate-600',
        badge: 'bg-slate-400 text-white',
        label: status
      };
  }
};

export default function App() {
  // Primary Role State: 'operator' | 'admin' | 'conductor'
  const [activeRole, setActiveRole] = useState('operator');

  // Shared Live Application State
  const [trips, setTrips] = useState(INITIAL_TRIPS);
  const [routes, setRoutes] = useState(INITIAL_ROUTES);
  const [operators, setOperators] = useState(INITIAL_OPERATORS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [toastMessage, setToastMessage] = useState(null);

  // Operator Specific State
  const [selectedTripForModal, setSelectedTripForModal] = useState(null);
  const [hoveredSeat, setHoveredSeat] = useState(null);
  const [fareEditTrip, setFareEditTrip] = useState(null);
  const [newFareInput, setNewFareInput] = useState('');

  // Admin Specific State
  const [routeSearch, setRouteSearch] = useState('');
  const [routeFilter, setRouteFilter] = useState('all');

  // Conductor Specific State (Operates on first active trip TRP-401 by default, switchable)
  const [conductorTripId, setConductorTripId] = useState('TRP-401');
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [tripStarted, setTripStarted] = useState(true);

  // Conductor Walk-In Booking Form State
  const [boardingStop, setBoardingStop] = useState('Mahishadal');
  const [droppingStop, setDroppingStop] = useState('Esplanade (Kolkata)');
  const [passengerGender, setPassengerGender] = useState('M');
  const [selectedSeatId, setSelectedSeatId] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [inspectedConductorSeat, setInspectedConductorSeat] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // --- COMPUTED METRICS ---
  const operatorMetrics = useMemo(() => {
    const activeBuses = trips.length;
    let totalSeats = 0;
    let bookedSeats = 0;
    let grossRevenue = 0;
    let onTimeCount = 0;

    trips.forEach(t => {
      totalSeats += t.totalSeats;
      const occupied = t.seats.filter(s => s.status !== 'available').length;
      bookedSeats += occupied;
      grossRevenue += (t.onlineRevenue + t.cashRevenue + t.upiRevenue);
      if (t.onTime) onTimeCount++;
    });

    return {
      activeBuses,
      occupancyRate: Math.round((bookedSeats / totalSeats) * 100),
      grossRevenue,
      onTimePerf: Math.round((onTimeCount / activeBuses) * 100),
      bookedSeats,
      totalSeats
    };
  }, [trips]);

  const adminMetrics = useMemo(() => {
    const totalOperators = operators.length + 38; // realistic platform total
    const totalBookings = 14820 + trips.reduce((acc, t) => acc + t.seats.filter(s => s.status !== 'available').length, 0);
    const totalGmv = trips.reduce((acc, t) => acc + t.onlineRevenue + t.cashRevenue + t.upiRevenue, 0) + 412500;
    const netCommission = Math.round(totalGmv * 0.085);
    return {
      totalOperators,
      totalBookings,
      netCommission,
      pendingDisputes: 3
    };
  }, [operators, trips]);

  const conductorTrip = useMemo(
    () => trips.find(t => t.id === conductorTripId) || trips[0],
    [trips, conductorTripId]
  );

  const availableSeatsForConductor = useMemo(
    () => conductorTrip.seats.filter(s => s.status === 'available'),
    [conductorTrip]
  );

  // Calculate dynamic segment fare for conductor walk-in booking
  const segmentFare = useMemo(() => {
    const fromIdx = INITIAL_STOPS.indexOf(boardingStop);
    const toIdx = INITIAL_STOPS.indexOf(droppingStop);
    const stopsDiff = Math.max(1, Math.abs(toIdx - fromIdx));
    return Math.min(conductorTrip.baseFare, Math.max(40, stopsDiff * 30));
  }, [boardingStop, droppingStop, conductorTrip.baseFare]);

  // --- HANDLERS ---
  const handleUpdateFare = (tripId) => {
    const parsed = parseInt(newFareInput, 10);
    if (isNaN(parsed) || parsed < 50) return;
    setTrips(prev => prev.map(t => t.id === tripId ? { ...t, baseFare: parsed } : t));
    setAuditLogs(prev => [{
      id: Date.now(),
      time: 'Just now',
      type: 'rule',
      text: `Operator updated base fare for ${tripId} to ₹${parsed}.`
    }, ...prev]);
    setFareEditTrip(null);
    showToast(`Updated base fare for ${tripId} to ₹${parsed}`);
  };

  const handleToggleRouteStatus = (routeId) => {
    setRoutes(prev => prev.map(r => {
      if (r.id === routeId) {
        const nextState = !r.active;
        setAuditLogs(logs => [{
          id: Date.now(),
          time: 'Just now',
          type: 'rule',
          text: `Admin ${nextState ? 'activated' : 'suspended'} master route ${r.name} (${r.id}).`
        }, ...logs]);
        showToast(`Route ${r.id} is now ${nextState ? 'Active' : 'Suspended'}`);
        return { ...r, active: nextState };
      }
      return r;
    }));
  };

  const handleOperatorAction = (opId, action) => {
    setOperators(prev => prev.map(op => {
      if (op.id === opId) {
        if (action === 'approve') {
          showToast(`${op.name} KYC approved & activated.`);
          return { ...op, status: 'Verified' };
        }
        if (action === 'settle') {
          showToast(`₹${op.payoutBalance.toLocaleString('en-IN')} settlement initiated for ${op.name}.`);
          setAuditLogs(logs => [{
            id: Date.now(),
            time: 'Just now',
            type: 'finance',
            text: `Admin disbursed ₹${op.payoutBalance.toLocaleString('en-IN')} payout to ${op.name}.`
          }, ...logs]);
          return { ...op, payoutBalance: 0 };
        }
      }
      return op;
    }));
  };

  const handleIssueWalkInTicket = (e) => {
    e.preventDefault();
    const targetSeatId = selectedSeatId || (availableSeatsForConductor[0]?.id ?? '');
    if (!targetSeatId) {
      showToast('No available seats left on this bus!');
      return;
    }

    const newPnr = `WLK-${Math.floor(1000 + Math.random() * 9000)}`;
    const newPassenger = {
      name: `Walk-In Passenger (${passengerGender})`,
      gender: passengerGender,
      pnr: newPnr,
      phone: `Counter ${paymentMode}`,
      from: boardingStop,
      to: droppingStop,
      fare: segmentFare
    };

    setTrips(prev => prev.map(t => {
      if (t.id !== conductorTrip.id) return t;
      return {
        ...t,
        cashRevenue: paymentMode === 'Cash' ? t.cashRevenue + segmentFare : t.cashRevenue,
        upiRevenue: paymentMode === 'UPI' ? t.upiRevenue + segmentFare : t.upiRevenue,
        seats: t.seats.map(s =>
          s.id === targetSeatId
            ? { ...s, status: 'boarded', passenger: newPassenger }
            : s
        )
      };
    }));

    if (!isOnline) {
      setOfflineQueueCount(c => c + 1);
      showToast(`Saved offline! Seat ${targetSeatId} issued (${newPnr}) via ${paymentMode}.`);
    } else {
      setAuditLogs(logs => [{
        id: Date.now(),
        time: 'Just now',
        type: 'sync',
        text: `Instant ${paymentMode} ticket (${newPnr}) issued for Seat ${targetSeatId} on ${conductorTrip.busNumber}.`
      }, ...logs]);
      showToast(`Ticket Issued! Seat ${targetSeatId} • ₹${segmentFare} (${paymentMode})`);
    }

    setSelectedSeatId('');
  };

  const handleToggleSyncMode = () => {
    if (!isOnline && offlineQueueCount > 0) {
      const synced = offlineQueueCount;
      setOfflineQueueCount(0);
      setIsOnline(true);
      setAuditLogs(logs => [{
        id: Date.now(),
        time: 'Just now',
        type: 'sync',
        text: `Synced ${synced} offline conductor ticket(s) from ${conductorTrip.busNumber} to cloud.`
      }, ...logs]);
      showToast(`Back Online! Synced ${synced} offline ticket(s) to server.`);
    } else {
      setIsOnline(!isOnline);
      showToast(!isOnline ? 'Connected to RouteSync Cloud' : 'Switched to Offline Local Mode');
    }
  };

  const handleConductorSeatStatusChange = (seatId, newStatus) => {
    setTrips(prev => prev.map(t => {
      if (t.id !== conductorTrip.id) return t;
      return {
        ...t,
        seats: t.seats.map(s => {
          if (s.id !== seatId) return s;
          if (newStatus === 'available') {
            return { ...s, status: 'available', passenger: null };
          }
          return { ...s, status: newStatus };
        })
      };
    }));
    setInspectedConductorSeat(null);
    showToast(`Seat ${seatId} updated to ${newStatus.replace('_', ' ').toUpperCase()}`);
  };

  // Filtered routes for Admin
  const filteredRoutes = routes.filter(r => {
    const matchesSearch = r.name.toLowerCase().includes(routeSearch.toLowerCase()) ||
      r.district.toLowerCase().includes(routeSearch.toLowerCase()) ||
      r.id.toLowerCase().includes(routeSearch.toLowerCase());
    if (routeFilter === 'active') return matchesSearch && r.active;
    if (routeFilter === 'inactive') return matchesSearch && !r.active;
    return matchesSearch;
  });

  // Active modal trip synced with latest state
  const activeModalTrip = selectedTripForModal
    ? trips.find(t => t.id === selectedTripForModal.id)
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12">
      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 animate-bounce">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between py-3 gap-3">
            {/* Brand & Live Status */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-200">
                  <Bus className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-bold tracking-tight text-slate-900">
                      RouteSync <span className="text-indigo-600">Fleet & Ticketing</span>
                    </h1>
                    <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Live Telemetry
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">South Bengal Regional Transit Network • INR (₹)</p>
                </div>
              </div>
            </div>

            {/* PROMINENT ROLE SWITCHER */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 self-start md:self-auto overflow-x-auto max-w-full">
              <button
                onClick={() => setActiveRole('operator')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeRole === 'operator'
                    ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Bus className="w-4 h-4" />
                Bus Operator
              </button>
              <button
                onClick={() => setActiveRole('admin')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeRole === 'admin'
                    ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                System Admin
              </button>
              <button
                onClick={() => setActiveRole('conductor')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeRole === 'conductor'
                    ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                Bus Conductor
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT CONTAINER */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* =====================================================================
            ROLE 1: BUS OPERATOR DASHBOARD
           ===================================================================== */}
        {activeRole === 'operator' && (
          <div className="space-y-6">
            {/* Role Context Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Fleet & Trip Operations</h2>
                <p className="text-sm text-slate-500">Operator: <span className="font-semibold text-slate-700">Bengal Coastal & Haldia Paribahan</span> • Live GPS & Seat Inventory</p>
              </div>
              <div className="text-xs text-slate-500 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                Updated just now • Auto-refresh active
              </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Buses on Route</span>
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Bus className="w-5 h-5" /></div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">{operatorMetrics.activeBuses}</span>
                  <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">100% GPS Online</span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Today's Occupancy Rate</span>
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg"><Users className="w-5 h-5" /></div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">{operatorMetrics.occupancyRate}%</span>
                  <span className="text-xs text-slate-500">({operatorMetrics.bookedSeats}/{operatorMetrics.totalSeats} seats)</span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Today's Gross Revenue</span>
                  <div className="p-2 bg-amber-50 text-amber-600 rounded-lg"><IndianRupee className="w-5 h-5" /></div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">₹{operatorMetrics.grossRevenue.toLocaleString('en-IN')}</span>
                  <span className="text-xs font-medium text-emerald-600">+12.4% vs avg</span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">On-Time Performance</span>
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Clock className="w-5 h-5" /></div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">{operatorMetrics.onTimePerf}%</span>
                  <span className="text-xs text-slate-500">NH-116 Corridor</span>
                </div>
              </div>
            </div>

            {/* Active Trips & Fleet Live Status Table */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Active Trips & Fleet Live Status</h3>
                  <p className="text-xs text-slate-500">Click "View Seat Map" to inspect real-time passenger manifest and seat statuses</p>
                </div>
                <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full self-start sm:self-auto">
                  {trips.length} Live Schedules
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-5">Route & Bus Info</th>
                      <th className="py-3.5 px-4">Crew Assigned</th>
                      <th className="py-3.5 px-4">Live Telemetry / Next Stop</th>
                      <th className="py-3.5 px-4">Seat Occupancy</th>
                      <th className="py-3.5 px-4">Base Fare</th>
                      <th className="py-3.5 px-5 text-right">Quick Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {trips.map(trip => {
                      const occupied = trip.seats.filter(s => s.status !== 'available').length;
                      const pct = Math.round((occupied / trip.totalSeats) * 100);
                      return (
                        <tr key={trip.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-4 px-5">
                            <div className="font-bold text-slate-900">{trip.route}</div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="font-mono text-xs font-semibold bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-200">
                                {trip.busNumber}
                              </span>
                              <span className="text-xs text-slate-500">{trip.busType}</span>
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <div className="text-xs text-slate-700"><span className="text-slate-400">Driver:</span> {trip.driver}</div>
                            <div className="text-xs text-slate-700 mt-0.5"><span className="text-slate-400">Cond:</span> {trip.conductor}</div>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
                              <Navigation className="w-3.5 h-3.5 text-indigo-600" />
                              {trip.currentStop}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-xs text-slate-500">Next: {trip.nextStop} ({trip.eta})</span>
                              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                trip.onTime ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                              }`}>
                                {trip.status}
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-4 min-w-[160px]">
                            <div className="flex justify-between text-xs font-semibold mb-1">
                              <span className="text-slate-700">{occupied}/{trip.totalSeats} Booked</span>
                              <span className="text-indigo-600">{pct}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  pct > 80 ? 'bg-emerald-500' : 'bg-indigo-600'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            {fareEditTrip === trip.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={newFareInput}
                                  onChange={(e) => setNewFareInput(e.target.value)}
                                  className="w-20 px-2 py-1 text-xs border border-indigo-400 rounded-lg focus:outline-none"
                                  placeholder="₹"
                                />
                                <button
                                  onClick={() => handleUpdateFare(trip.id)}
                                  className="p-1 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="font-bold text-slate-900">₹{trip.baseFare}</div>
                            )}
                          </td>
                          <td className="py-4 px-5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => setSelectedTripForModal(trip)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View Seat Map
                              </button>
                              <button
                                onClick={() => {
                                  setFareEditTrip(fareEditTrip === trip.id ? null : trip.id);
                                  setNewFareInput(String(trip.baseFare));
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                                title="Adjust Base Fare"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                                Fare
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Revenue & Occupancy Breakdown Visual Bars */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Route-Wise Revenue & Collection Breakdown</h3>
                  <p className="text-xs text-slate-500">Comparison of Online Portal Bookings vs. On-Bus Cash & UPI Collections</p>
                </div>
                <TrendingUp className="w-5 h-5 text-indigo-600" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {trips.map(t => {
                  const total = t.onlineRevenue + t.cashRevenue + t.upiRevenue;
                  const onlinePct = Math.round((t.onlineRevenue / total) * 100);
                  const upiPct = Math.round((t.upiRevenue / total) * 100);
                  const cashPct = 100 - onlinePct - upiPct;
                  return (
                    <div key={t.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                      <div className="flex justify-between items-center mb-2">
                        <div>
                          <span className="text-sm font-bold text-slate-800">{t.route}</span>
                          <span className="ml-2 text-xs font-mono text-slate-500">({t.busNumber})</span>
                        </div>
                        <span className="text-sm font-bold text-indigo-700">₹{total.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="w-full h-3 rounded-full overflow-hidden flex bg-slate-200">
                        <div style={{ width: `${onlinePct}%` }} className="bg-indigo-600" title={`Online: ₹${t.onlineRevenue}`} />
                        <div style={{ width: `${upiPct}%` }} className="bg-emerald-500" title={`UPI: ₹${t.upiRevenue}`} />
                        <div style={{ width: `${cashPct}%` }} className="bg-amber-400" title={`Cash: ₹${t.cashRevenue}`} />
                      </div>
                      <div className="flex flex-wrap gap-4 mt-2.5 text-xs text-slate-600">
                        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-600" /> Online: ₹{t.onlineRevenue} ({onlinePct}%)</span>
                        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Bus UPI: ₹{t.upiRevenue} ({upiPct}%)</span>
                        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Cash: ₹{t.cashRevenue} ({cashPct}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* =====================================================================
            ROLE 2: SYSTEM ADMIN DASHBOARD
           ===================================================================== */}
        {activeRole === 'admin' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Platform Governance, Routes & Financials</h2>
              <p className="text-sm text-slate-500">Central Administration Console • Master Stop Registry, Operator Settlements & Audit Stream</p>
            </div>

            {/* Admin KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Registered Operators</span>
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Building2 className="w-5 h-5" /></div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">{adminMetrics.totalOperators}</span>
                  <span className="text-xs font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">1 Pending KYC</span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Platform Bookings</span>
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Ticket className="w-5 h-5" /></div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">{adminMetrics.totalBookings.toLocaleString('en-IN')}</span>
                  <span className="text-xs text-emerald-600 font-medium">+18% MoM</span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Net Commission Earned</span>
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg"><IndianRupee className="w-5 h-5" /></div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">₹{adminMetrics.netCommission.toLocaleString('en-IN')}</span>
                  <span className="text-xs text-slate-500">8.5% avg take-rate</span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Refund / Dispute Queue</span>
                  <div className="p-2 bg-rose-50 text-rose-600 rounded-lg"><AlertCircle className="w-5 h-5" /></div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">{adminMetrics.pendingDisputes}</span>
                  <span className="text-xs text-slate-500">SLA &lt; 2 hrs</span>
                </div>
              </div>
            </div>

            {/* Master Route & Stop Management Table */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Master Route & Stop Registry</h3>
                  <p className="text-xs text-slate-500">Toggle route availability across all passenger booking apps and conductor terminals</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={routeSearch}
                      onChange={(e) => setRouteSearch(e.target.value)}
                      placeholder="Search route or district..."
                      className="pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <select
                    value={routeFilter}
                    onChange={(e) => setRouteFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none"
                  >
                    <option value="all">All Status</option>
                    <option value="active">Active Only</option>
                    <option value="inactive">Suspended Only</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-5">Route ID & Corridor</th>
                      <th className="py-3 px-4">District Jurisdiction</th>
                      <th className="py-3 px-4">Shared Stops</th>
                      <th className="py-3 px-4">Daily Trips</th>
                      <th className="py-3 px-4">Base Fare</th>
                      <th className="py-3 px-5 text-right">Status Toggle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredRoutes.map(route => (
                      <tr key={route.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5">
                          <span className="font-mono text-xs font-bold text-indigo-600 mr-2">{route.id}</span>
                          <span className="font-semibold text-slate-900">{route.name}</span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-md">
                            <MapPin className="w-3 h-3 text-slate-500" />
                            {route.district}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-slate-700">{route.stops} Geo-Fenced Stops</td>
                        <td className="py-3.5 px-4 text-xs font-medium text-slate-700">{route.schedules} Schedules/day</td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">₹{route.baseFare}</td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            onClick={() => handleToggleRouteStatus(route.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                              route.active
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full ${route.active ? 'bg-emerald-600' : 'bg-slate-500'}`} />
                            {route.active ? 'Active' : 'Suspended'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Split: Operator Approval & Settlement Queue + System Health Feed */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Operator Settlement Queue */}
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="text-base font-bold text-slate-900">Operator Verification & Payout Settlement Queue</h3>
                  <p className="text-xs text-slate-500">Approve partner onboarding KYC or disburse pending escrow balances</p>
                </div>
                <div className="divide-y divide-slate-100">
                  {operators.map(op => (
                    <div key={op.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{op.name}</span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            op.status === 'Verified'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {op.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          Fleet Size: <strong className="text-slate-700">{op.buses} Buses</strong> • Commission Slab: <strong className="text-slate-700">{op.commissionRate}</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-[11px] text-slate-400 uppercase font-semibold">Escrow Balance</div>
                          <div className="text-sm font-bold text-slate-900">₹{op.payoutBalance.toLocaleString('en-IN')}</div>
                        </div>
                        {op.status !== 'Verified' ? (
                          <button
                            onClick={() => handleOperatorAction(op.id, 'approve')}
                            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg shadow-sm"
                          >
                            Approve KYC
                          </button>
                        ) : (
                          <button
                            disabled={op.payoutBalance === 0}
                            onClick={() => handleOperatorAction(op.id, 'settle')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg shadow-sm ${
                              op.payoutBalance > 0
                                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            {op.payoutBalance > 0 ? 'Disburse Payout' : 'Settled'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* System Health & Audit Feed */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-indigo-600" />
                    System Health & Audit Feed
                  </h3>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">99.98% Uptime</span>
                </div>
                <div className="space-y-3.5">
                  {auditLogs.map(log => (
                    <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 text-xs">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span className="uppercase font-bold text-indigo-600">{log.type}</span>
                        <span>{log.time}</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{log.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =====================================================================
            ROLE 3: BUS CONDUCTOR DASHBOARD (MOBILE-FIRST ON-TRIP CONSOLE)
           ===================================================================== */}
        {activeRole === 'conductor' && (
          <div className="max-w-4xl mx-auto space-y-5">
            {/* Top Mobile Console Bar: Bus Switcher & Offline/Online Sync Toggle */}
            <div className="bg-slate-900 text-white p-4 sm:p-5 rounded-2xl shadow-lg">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 bg-indigo-600 rounded-lg font-mono text-xs font-bold">
                    {conductorTrip.id}
                  </span>
                  <select
                    value={conductorTripId}
                    onChange={(e) => setConductorTripId(e.target.value)}
                    className="bg-slate-800 text-white text-sm font-semibold px-3 py-1.5 rounded-lg border border-slate-700 focus:outline-none"
                  >
                    {trips.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.busNumber} • {t.route}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Offline / Online Sync Pill */}
                <button
                  onClick={handleToggleSyncMode}
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    isOnline
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30'
                  }`}
                >
                  {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
                  {isOnline ? 'Online • Cloud Synced' : `Offline Mode (${offlineQueueCount} Pending)`}
                  {!isOnline && offlineQueueCount > 0 && (
                    <span className="ml-1 underline flex items-center gap-0.5">
                      <RefreshCw className="w-3 h-3" /> Sync Now
                    </span>
                  )}
                </button>
              </div>

              {/* Active Trip Header Info */}
              <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Active Duty Route</div>
                  <h2 className="text-lg sm:text-xl font-bold mt-0.5">{conductorTrip.route}</h2>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-300">
                    <span>Dep: <strong>{conductorTrip.departure}</strong></span>
                    <span>•</span>
                    <span className="text-amber-300 font-semibold">Next Stop: {conductorTrip.nextStop} ({conductorTrip.eta})</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setTripStarted(!tripStarted);
                    showToast(!tripStarted ? 'Trip marked IN TRANSIT' : 'Trip marked COMPLETED');
                  }}
                  className={`px-4 py-3 rounded-xl text-xs sm:text-sm font-bold shadow-md transition-all ${
                    tripStarted
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                  }`}
                >
                  {tripStarted ? '● Trip Active (Tap to Complete)' : 'Start Trip Duty'}
                </button>
              </div>
            </div>

            {/* Shift Cash & UPI Collection Summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">App / Online</div>
                <div className="text-lg sm:text-2xl font-bold text-indigo-600 mt-1">
                  ₹{conductorTrip.onlineRevenue.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Pre-paid</div>
              </div>
              <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">Bus UPI QR</div>
                <div className="text-lg sm:text-2xl font-bold text-emerald-600 mt-1">
                  ₹{conductorTrip.upiRevenue.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Verified</div>
              </div>
              <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">Cash in Hand</div>
                <div className="text-lg sm:text-2xl font-bold text-amber-600 mt-1">
                  ₹{conductorTrip.cashRevenue.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Handover</div>
              </div>
            </div>

            {/* Two-Column Mobile/Tablet Operational Workspace */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Quick Counter / Walk-In Ticket Booking Widget */}
              <div className="md:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm h-fit">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Ticket className="w-5 h-5" /></div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Instant Walk-In Ticket</h3>
                    <p className="text-xs text-slate-500">Issue & auto-board passenger in 1 tap</p>
                  </div>
                </div>

                <form onSubmit={handleIssueWalkInTicket} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Boarding Stop</label>
                    <select
                      value={boardingStop}
                      onChange={(e) => setBoardingStop(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50 font-medium focus:outline-none focus:border-indigo-500"
                    >
                      {INITIAL_STOPS.slice(0, -1).map(stop => (
                        <option key={stop} value={stop}>{stop}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Dropping Stop</label>
                    <select
                      value={droppingStop}
                      onChange={(e) => setDroppingStop(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50 font-medium focus:outline-none focus:border-indigo-500"
                    >
                      {INITIAL_STOPS.slice(1).map(stop => (
                        <option key={stop} value={stop}>{stop}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Passenger Gender</label>
                      <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                        {['M', 'F', 'O'].map(g => (
                          <button
                            type="button"
                            key={g}
                            onClick={() => setPassengerGender(g)}
                            className={`py-1.5 text-xs font-bold rounded-lg transition-colors ${
                              passengerGender === g
                                ? 'bg-white text-indigo-700 shadow-sm'
                                : 'text-slate-600'
                            }`}
                          >
                            {g === 'M' ? 'Male' : g === 'F' ? 'Fem' : 'Oth'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Seat Number</label>
                      <select
                        value={selectedSeatId}
                        onChange={(e) => setSelectedSeatId(e.target.value)}
                        className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-xl bg-white font-bold text-slate-800 focus:outline-none"
                      >
                        <option value="">Auto ({availableSeatsForConductor[0]?.id || 'Full'})</option>
                        {availableSeatsForConductor.map(s => (
                          <option key={s.id} value={s.id}>Seat {s.id}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Payment Mode Selector */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Mode</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMode('UPI')}
                        className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                          paymentMode === 'UPI'
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <CreditCard className="w-4 h-4" /> UPI QR
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMode('Cash')}
                        className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                          paymentMode === 'Cash'
                            ? 'bg-amber-50 border-amber-500 text-amber-800'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <Banknote className="w-4 h-4" /> Cash
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={availableSeatsForConductor.length === 0}
                    className="w-full py-3.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl shadow-md shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    Issue Instant Ticket • ₹{segmentFare}
                  </button>
                </form>
              </div>

              {/* Interactive Boarding & Seat Verification Grid */}
              <div className="md:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Tap Seat to Verify / Board</h3>
                    <p className="text-xs text-slate-500">
                      Available: <strong>{availableSeatsForConductor.length}</strong> • Boarded: <strong>{conductorTrip.seats.filter(s => s.status === 'boarded').length}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-500" /> Boarded</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-blue-400" /> Male</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-pink-400" /> Female</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded border border-slate-400 bg-white" /> Open</span>
                  </div>
                </div>

                {/* Selected Seat Quick Verification Drawer inside Card */}
                {inspectedConductorSeat && (
                  <div className="mb-4 p-3.5 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-indigo-500 rounded font-mono text-xs font-bold">
                          Seat {inspectedConductorSeat.id}
                        </span>
                        <span className="text-xs font-mono text-slate-300">
                          {inspectedConductorSeat.passenger?.pnr || 'UNASSIGNED'}
                        </span>
                      </div>
                      <div className="text-sm font-bold mt-1">
                        {inspectedConductorSeat.passenger?.name || 'Available Seat'}
                      </div>
                      {inspectedConductorSeat.passenger && (
                        <div className="text-xs text-slate-300">
                          {inspectedConductorSeat.passenger.from} → {inspectedConductorSeat.passenger.to}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {inspectedConductorSeat.status !== 'available' && (
                        <>
                          <button
                            onClick={() => handleConductorSeatStatusChange(inspectedConductorSeat.id, 'boarded')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg"
                          >
                            <UserCheck className="w-3.5 h-3.5" /> Mark Boarded
                          </button>
                          <button
                            onClick={() => handleConductorSeatStatusChange(inspectedConductorSeat.id, 'available')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg"
                          >
                            <UserX className="w-3.5 h-3.5" /> No-Show / Free
                          </button>
                        </>
                      )}
                      {inspectedConductorSeat.status === 'available' && (
                        <button
                          onClick={() => {
                            setSelectedSeatId(inspectedConductorSeat.id);
                            setInspectedConductorSeat(null);
                            showToast(`Seat ${inspectedConductorSeat.id} selected in ticket form`);
                          }}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg"
                        >
                          Select for Walk-In
                        </button>
                      )}
                      <button
                        onClick={() => setInspectedConductorSeat(null)}
                        className="p-1.5 text-slate-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 2x2 Bus Deck Grid */}
                <div className="bg-slate-100 p-4 rounded-2xl border border-slate-200">
                  <div className="flex justify-between items-center pb-3 mb-3 border-b border-slate-300 text-xs font-bold text-slate-500">
                    <span>FRONT ENTRANCE</span>
                    <span className="px-2.5 py-1 bg-slate-700 text-white rounded-md">DRIVER CABIN</span>
                  </div>

                  <div className="space-y-2.5">
                    {Array.from({ length: 9 }, (_, rIdx) => {
                      const rowNum = rIdx + 1;
                      const rowSeats = conductorTrip.seats.filter(s => s.row === rowNum);
                      return (
                        <div key={rowNum} className="grid grid-cols-5 gap-2 items-center">
                          {/* Left Pair (A, B) */}
                          {rowSeats.slice(0, 2).map(seat => {
                            const vis = getSeatVisual(seat.status);
                            return (
                              <button
                                key={seat.id}
                                onClick={() => setInspectedConductorSeat(seat)}
                                className={`py-2.5 px-1 rounded-xl border-2 text-xs font-bold transition-transform active:scale-95 flex flex-col items-center justify-center ${vis.bg}`}
                              >
                                <span>{seat.id}</span>
                                <span className="text-[10px] opacity-80 truncate max-w-full">
                                  {seat.status === 'available' ? 'Open' : seat.status === 'boarded' ? '✓ In' : seat.passenger?.gender}
                                </span>
                              </button>
                            );
                          })}

                          {/* Center Aisle */}
                          <div className="text-center text-[10px] font-bold text-slate-400">
                            R{rowNum}
                          </div>

                          {/* Right Pair (C, D) */}
                          {rowSeats.slice(2, 4).map(seat => {
                            const vis = getSeatVisual(seat.status);
                            return (
                              <button
                                key={seat.id}
                                onClick={() => setInspectedConductorSeat(seat)}
                                className={`py-2.5 px-1 rounded-xl border-2 text-xs font-bold transition-transform active:scale-95 flex flex-col items-center justify-center ${vis.bg}`}
                              >
                                <span>{seat.id}</span>
                                <span className="text-[10px] opacity-80 truncate max-w-full">
                                  {seat.status === 'available' ? 'Open' : seat.status === 'boarded' ? '✓ In' : seat.passenger?.gender}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* =====================================================================
          OPERATOR INTERACTIVE SEAT LAYOUT MODAL
         ===================================================================== */}
      {activeModalTrip && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded">
                    {activeModalTrip.busNumber}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">{activeModalTrip.route}</h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live Seat Manifest • Hover or click any seat to inspect passenger PNR & boarding segment
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedTripForModal(null);
                  setHoveredSeat(null);
                }}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Bus Deck Visual Layout */}
              <div className="md:col-span-7 bg-slate-100 p-4 rounded-2xl border border-slate-200">
                <div className="flex justify-between items-center pb-3 mb-3 border-b border-slate-300 text-xs font-bold text-slate-500">
                  <span>DOOR / ENTRY</span>
                  <span className="px-2.5 py-1 bg-slate-800 text-white rounded">DRIVER</span>
                </div>

                <div className="space-y-2">
                  {Array.from({ length: 9 }, (_, rIdx) => {
                    const rowNum = rIdx + 1;
                    const rowSeats = activeModalTrip.seats.filter(s => s.row === rowNum);
                    return (
                      <div key={rowNum} className="grid grid-cols-5 gap-2 items-center">
                        {rowSeats.slice(0, 2).map(seat => {
                          const vis = getSeatVisual(seat.status);
                          const isSelected = hoveredSeat?.id === seat.id;
                          return (
                            <button
                              key={seat.id}
                              onMouseEnter={() => setHoveredSeat(seat)}
                              onClick={() => setHoveredSeat(seat)}
                              className={`py-2 rounded-lg border-2 text-xs font-bold transition-all ${vis.bg} ${
                                isSelected ? 'ring-2 ring-indigo-600 scale-105' : ''
                              }`}
                            >
                              {seat.id}
                            </button>
                          );
                        })}
                        <div className="text-center text-[10px] font-semibold text-slate-400">AISLE</div>
                        {rowSeats.slice(2, 4).map(seat => {
                          const vis = getSeatVisual(seat.status);
                          const isSelected = hoveredSeat?.id === seat.id;
                          return (
                            <button
                              key={seat.id}
                              onMouseEnter={() => setHoveredSeat(seat)}
                              onClick={() => setHoveredSeat(seat)}
                              className={`py-2 rounded-lg border-2 text-xs font-bold transition-all ${vis.bg} ${
                                isSelected ? 'ring-2 ring-indigo-600 scale-105' : ''
                              }`}
                            >
                              {seat.id}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Legend & Passenger Tooltip Details Panel */}
              <div className="md:col-span-5 flex flex-col justify-between space-y-4">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">6-Status Legend</h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="w-3 h-3 rounded bg-white border border-slate-400" /> Available
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="w-3 h-3 rounded bg-blue-400" /> Booked Male
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="w-3 h-3 rounded bg-pink-400" /> Booked Female
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="w-3 h-3 rounded bg-emerald-500" /> Boarded
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="w-3 h-3 rounded bg-amber-400" /> Reserved
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="w-3 h-3 rounded bg-slate-800" /> Crew / Staff
                    </div>
                  </div>
                </div>

                {/* Passenger Inspector Card */}
                <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 flex-1 flex flex-col justify-center">
                  {hoveredSeat ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-indigo-700">Seat {hoveredSeat.id} Inspector</span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${getSeatVisual(hoveredSeat.status).badge}`}>
                          {getSeatVisual(hoveredSeat.status).label}
                        </span>
                      </div>
                      {hoveredSeat.passenger ? (
                        <div className="pt-1 space-y-1.5 text-xs">
                          <div className="text-sm font-bold text-slate-900">{hoveredSeat.passenger.name}</div>
                          <div className="text-slate-600">PNR: <strong className="font-mono">{hoveredSeat.passenger.pnr}</strong> • Gender: <strong>{hoveredSeat.passenger.gender}</strong></div>
                          <div className="text-slate-600">Contact: <strong>{hoveredSeat.passenger.phone}</strong></div>
                          <div className="pt-1 flex items-center gap-1.5 font-semibold text-slate-800">
                            <span>{hoveredSeat.passenger.from}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
                            <span>{hoveredSeat.passenger.to}</span>
                          </div>
                          <div className="text-emerald-700 font-bold">Ticket Fare: ₹{hoveredSeat.passenger.fare}</div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-600 pt-1">
                          This seat is currently unsold and open for web, app, or conductor walk-in booking.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="text-center text-xs text-slate-500 py-6">
                      <QrCode className="w-8 h-8 text-indigo-400 mx-auto mb-2" />
                      Select or hover over any seat on the bus layout to inspect passenger details.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}