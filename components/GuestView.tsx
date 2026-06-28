'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  arrayUnion, 
  onSnapshot, 
  query, 
  where 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { MenuItem, DEFAULT_MENU_ITEMS } from '../lib/menu-data';
import QRCode from 'qrcode';
import { 
  ShoppingBag, 
  ChevronRight, 
  Plus, 
  Minus, 
  X, 
  Check, 
  LogOut, 
  User, 
  Clock, 
  QrCode, 
  Share2 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Type declarations
export interface Table {
  id: string;
  name: string;
  activeSessionId?: string;
}

export interface DeviceMember {
  deviceFingerprint: string;
  userAgent: string;
  joinedAt: string;
}

export interface TableSession {
  id: string;
  tableId: string;
  code: string;
  status: 'active' | 'closed';
  createdAt: string;
  joinedDevices?: DeviceMember[];
}

export interface OrderItem {
  menuId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  sessionId: string;
  tableId: string;
  items: OrderItem[];
  status: 'pending' | 'preparing' | 'cooked' | 'delivered';
  deviceFingerprint: string;
  createdAt: string;
  subtotal: number;
  whatsappNumber?: string;
}

export default function GuestView() {
  // Navigation & Menu states
  const [menuItems, setMenuItems] = useState<MenuItem[]>(DEFAULT_MENU_ITEMS);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Active Session & DB states
  const [tables, setTables] = useState<Table[]>([]);
  const [activeSession, setActiveSession] = useState<TableSession | null>(null);
  const [boundTable, setBoundTable] = useState<Table | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [sessionCode, setSessionCode] = useState<string>('');
  const [isOnboarded, setIsOnboarded] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');

  // UI Panels
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isShareOpen, setIsShareOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'menu' | 'orders'>('menu');

  // Cart & Orders
  const [cart, setCart] = useState<{ item: MenuItem; quantity: number }[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);

  // Join URL
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const joinUrl = (typeof window !== 'undefined' && activeSession)
    ? `${window.location.origin}?join=${activeSession.id}`
    : '';

  // Storage and device properties
  const [deviceToken, setDeviceToken] = useState<string>('');
  const [deviceFingerprint, setDeviceFingerprint] = useState<string>('');
  const [whatsappNumber, setWhatsappNumber] = useState<string>('');

  // Force system logout if expired or closed
  const handleLogoutForce = () => {
    localStorage.removeItem('active_session_id');
    localStorage.removeItem('active_table_id');
    setActiveSession(null);
    setBoundTable(null);
    setIsOnboarded(false);
    setSelectedTableId('');
    setSessionCode('');
    setMyOrders([]);
    setCart([]);
  };

  // Resume Session helper
  const resumeCachedSession = async (sessId: string, tableId: string, fp: string, tok: string) => {
    try {
      const sessDoc = await getDoc(doc(db, 'sessions', sessId));
      if (sessDoc.exists()) {
        const data = sessDoc.data();
        if (data.status === 'active') {
          setActiveSession({ id: sessId, ...data } as TableSession);
          setSelectedTableId(tableId);
          setIsOnboarded(true);
        } else {
          handleLogoutForce();
        }
      } else {
        handleLogoutForce();
      }
    } catch (_) {
      handleLogoutForce();
    }
  };

  // Join table via QR link token (token is the sessionId itself)
  const handleJoinSessionByToken = async (sessId: string, fp: string, tok: string) => {
    try {
      const sDoc = await getDoc(doc(db, 'sessions', sessId));
      if (!sDoc.exists() || sDoc.data().status !== 'active') {
        setAuthError('Invitation link is expired or bill has been generated.');
        return;
      }

      const activeSess = { id: sessId, ...sDoc.data() } as TableSession;

      // Device check: is this fingerprint already in device list?
      const devices = activeSess.joinedDevices || [];
      const exists = devices.some((d) => d.deviceFingerprint === fp);

      if (!exists) {
        const newDevice = {
          deviceFingerprint: fp,
          userAgent: navigator.userAgent,
          joinedAt: new Date().toISOString(),
        };
        await updateDoc(doc(db, 'sessions', sessId), {
          joinedDevices: arrayUnion(newDevice),
        });
      }

      // Store in storage
      localStorage.setItem('active_session_id', sessId);
      localStorage.setItem('active_table_id', activeSess.tableId);

      setActiveSession(activeSess);
      setSelectedTableId(activeSess.tableId);
      setIsOnboarded(true);

      // Clean query parameter from URL bar to handle beautifully
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (e) {
      console.error(e);
      setAuthError('Failed to join invitation session.');
    }
  };

  // Regular Session Code verification (onboarding)
  const handleVerifyTableCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!selectedTableId || !sessionCode) {
      setAuthError('Please fill in both Table Number and Session Code.');
      return;
    }

    try {
      // Find table record
      const tDoc = await getDoc(doc(db, 'tables', selectedTableId));
      if (!tDoc.exists()) {
        setAuthError('Table configuration not found!');
        return;
      }
      const tData = tDoc.data() as Table;
      if (!tData.activeSessionId) {
        setAuthError('No active session. Ask staff to activate Table Code, or check Admin Panel!');
        return;
      }

      // Check session code
      const sDoc = await getDoc(doc(db, 'sessions', tData.activeSessionId));
      if (sDoc.exists() && sDoc.data().code === sessionCode.trim()) {
        // Authenticated! Add device binding
        const devices = sDoc.data().joinedDevices || [];
        const exists = devices.some((d: any) => d.deviceFingerprint === deviceFingerprint);

        if (!exists) {
          const newDevice = {
            deviceFingerprint,
            userAgent: navigator.userAgent,
            joinedAt: new Date().toISOString(),
          };
          await updateDoc(doc(db, 'sessions', tData.activeSessionId), {
            joinedDevices: arrayUnion(newDevice),
          });
        }

        // Write local caching
        localStorage.setItem('active_session_id', tData.activeSessionId);
        localStorage.setItem('active_table_id', selectedTableId);

        setActiveSession({ id: tData.activeSessionId, ...sDoc.data() } as TableSession);
        setIsOnboarded(true);
      } else {
        setAuthError('Invalid Session Code for this table. Please ask staff.');
      }
    } catch (err) {
      console.error(err);
      setAuthError('Security verification failed. Please try again.');
    }
  };

  // Mount: Load basic context, check if link joins table session
  useEffect(() => {
    // Generate simple stable browser identifiers from storage
    let fp = localStorage.getItem('qr_guest_fingerprint');
    let tok = localStorage.getItem('qr_guest_token');

    if (!fp) {
      fp = 'FP_' + Math.floor(100000 + Math.random() * 900000).toString();
      localStorage.setItem('qr_guest_fingerprint', fp);
    }
    if (!tok) {
      tok = 'TOK_' + Math.floor(10000000 + Math.random() * 90000000).toString();
      localStorage.setItem('qr_guest_token', tok);
    }
    setDeviceFingerprint(fp);
    setDeviceToken(tok);

    // Load active tables list via snapshot
    const unsubTablesListOnboarding = onSnapshot(collection(db, 'tables'), (snap) => {
      const list: Table[] = [];
      snap.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as Table);
      });
      list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      setTables(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'tables');
    });

    // Populate active menu list
    getDocs(collection(db, 'menu')).then((snap) => {
      const items: MenuItem[] = [];
      snap.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as MenuItem);
      });
      if (items.length > 0) {
        setMenuItems(items);
      }
    }).catch((error) => {
      console.warn("Failed to fetch menu:", error);
    });

    // Handle initial link scan vs manual cache check
    const urlParams = new URLSearchParams(window.location.search);
    const tableParam = urlParams.get('table');
    if (tableParam) {
      setSelectedTableId(tableParam);
    }

    const joinToken = urlParams.get('join'); // This is a join session token!

    setTimeout(() => {
      if (joinToken) {
        handleJoinSessionByToken(joinToken, fp, tok);
      } else {
        const cachedSessId = localStorage.getItem('active_session_id');
        const cachedTableId = localStorage.getItem('active_table_id');
        if (cachedSessId && cachedTableId) {
          resumeCachedSession(cachedSessId, cachedTableId, fp, tok);
        }
      }
    }, 50);

    return () => {
      unsubTablesListOnboarding();
    };
  }, []);

  // Monitor live session updates, order changes, and table info
  useEffect(() => {
    if (!activeSession) return;

    // Load current table info
    const unsubTable = onSnapshot(doc(db, 'tables', activeSession.tableId), (snapItem) => {
      if (snapItem.exists()) {
        setBoundTable(snapItem.data() as Table);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `tables/${activeSession.tableId}`);
    });

    // Monitor table session termination or modifications
    const unsubSession = onSnapshot(doc(db, 'sessions', activeSession.id), (docSnap) => {
      if (!docSnap.exists()) {
        handleLogoutForce();
        return;
      }
      const data = docSnap.data();
      if (data.status === 'closed') {
        alert('This table session has been settled & closed! Thank you for dining with us.');
        handleLogoutForce();
        return;
      }
      setActiveSession({ id: activeSession.id, ...data } as TableSession);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `sessions/${activeSession.id}`);
    });

    // Listen to orders for this session
    const oQuery = query(collection(db, 'orders'), where('sessionId', '==', activeSession.id));
    const unsubOrders = onSnapshot(oQuery, (snapList) => {
      const list: Order[] = [];
      snapList.forEach((oDoc) => {
        list.push({ id: oDoc.id, ...oDoc.data() } as Order);
      });
      // Sort orders chronologically
      list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      setMyOrders(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'orders');
    });

    return () => {
      unsubTable();
      unsubSession();
      unsubOrders();
    };
  }, [activeSession]);

  // Update dynamic friend QR canvas element
  useEffect(() => {
    if (qrCanvasRef.current && joinUrl) {
      QRCode.toCanvas(qrCanvasRef.current, joinUrl, {
        width: 140,
        margin: 1,
        color: {
          dark: '#111827',
          light: '#FFFFFF',
        },
      }, (err) => {
        if (err) console.error(err);
      });
    }
  }, [joinUrl, qrCanvasRef.current]);

  // Categories helper
  const uniqueCategories = ['All', ...Array.from(new Set(menuItems.map((item) => item.category)))];

  // Filtered menus
  const filteredMenuItems = menuItems.filter((m) => {
    const matchesCategory = selectedCategory === 'All' || m.category === selectedCategory;
    const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          m.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Cart operations
  const modifyCartQuantity = (item: MenuItem, delta: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item.id === item.id);
      if (idx === -1) {
        if (delta > 0) return [...prev, { item, quantity: delta }];
        return prev;
      }
      const nextQuantity = prev[idx].quantity + delta;
      if (nextQuantity <= 0) {
        return prev.filter((_, i) => i !== idx);
      }
      const updated = [...prev];
      updated[idx] = { ...updated[idx], quantity: nextQuantity };
      return updated;
    });
  };

  const getCartQuantityCount = (itemId: string) => {
    return cart.find((c) => c.item.id === itemId)?.quantity || 0;
  };

  const cartSubtotal = cart.reduce((acc, c) => acc + c.item.price * c.quantity, 0);
  const totalCartCount = cart.reduce((acc, c) => acc + c.quantity, 0);

  // Send order to kitchen
  const handleSubmitOrder = async () => {
    if (!activeSession || cart.length === 0) return;

    try {
      const orderItems = cart.map((c) => ({
        menuId: c.item.id,
        name: c.item.name,
        quantity: c.quantity,
        price: c.item.price,
      }));

      const newOrderRef = doc(collection(db, 'orders'));
      const orderPayload: Order = {
        id: newOrderRef.id,
        sessionId: activeSession.id,
        tableId: activeSession.tableId,
        items: orderItems,
        status: 'pending',
        deviceFingerprint,
        createdAt: new Date().toISOString(),
        subtotal: cartSubtotal,
        whatsappNumber: whatsappNumber.trim(),
      };

      await setDoc(newOrderRef, orderPayload);
      setCart([]);
      setIsCartOpen(false);
      setActiveTab('orders');
    } catch (e) {
      console.error(e);
      alert('Failed to transmit order. Refresh and retry.');
    }
  };

  // View Layout Render
  return (
    <div id="guest-view-root" className="flex flex-col h-screen max-w-md mx-auto bg-white shadow-xl relative overflow-hidden text-[#111827]">
      <AnimatePresence mode="wait">
        {!isOnboarded ? (
          /* ONBOARDING FLOW - Manual table code check */
          <motion.div 
            key="onboarding"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="flex-1 flex flex-col justify-between p-8 bg-[#F9FAFB]"
          >
            <div className="flex-1 flex flex-col justify-center mt-12">
              <div className="flex items-center gap-3 justify-center mb-8">
                <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-sm">
                  <span className="text-white font-bold text-xl">Q</span>
                </div>
                <span className="font-bold text-2xl tracking-tight text-gray-950 font-sans">QR Dine</span>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <div className="text-center mb-6">
                  <h2 className="text-lg font-bold text-gray-900 tracking-tight">Access Table Session</h2>
                  <p className="text-xs text-gray-500 mt-1">Select table and enter numeric access code shown on the table poster.</p>
                </div>

                <form onSubmit={handleVerifyTableCode} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Select Table</label>
                    <select
                      value={selectedTableId}
                      onChange={(e) => setSelectedTableId(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 text-sm rounded-lg p-3 outline-none focus:border-blue-500 font-medium cursor-pointer transition-colors"
                    >
                      <option value="">-- Choose Table Number --</option>
                      {tables.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} {t.activeSessionId ? '(Active)' : '(Inactive)'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">6-Digit Session Code</label>
                    <input
                      type="text"
                      maxLength={8}
                      placeholder="e.g. XF-9201"
                      value={sessionCode}
                      onChange={(e) => setSessionCode(e.target.value.toUpperCase())}
                      className="w-full bg-gray-50 border border-gray-200 text-sm rounded-lg p-3 tracking-widest text-center font-mono font-bold outline-none focus:border-blue-500 transition-colors"
                    />
                  </div>

                  {authError && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="p-3 bg-red-50 border border-red-100 rounded-lg text-xs font-medium text-red-600 text-center"
                    >
                      {authError}
                    </motion.div>
                  )}

                  <button
                    type="submit"
                    className="w-full bg-blue-600 text-white py-3 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm"
                  >
                    Enter Table Session
                  </button>
                </form>
              </div>
            </div>

            <div className="mt-8 text-center text-xs text-gray-400 font-medium">
              Powered by QR Dine Secure Network
            </div>
          </motion.div>
        ) : (
          /* ACTIVE SHOPPING AND MENU FLOW */
          <motion.div 
            key="dashboard"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 flex flex-col h-full bg-white relative"
          >
            {/* Elegant Minimalist Header */}
            <header className="px-5 py-4 border-b border-gray-100 flex justify-between items-center bg-[#F9FAFB]">
              <div>
                <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider leading-none">Dining Session</p>
                <h3 className="text-base font-bold text-gray-900 mt-1 flex items-center gap-1.5 leading-none">
                  {boundTable ? boundTable.name : 'Table Session'}
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full inline-block animate-pulse"></span>
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setIsShareOpen(true)}
                  className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-100 transition-colors"
                  title="Invite Friends"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button 
                  onClick={handleLogoutForce}
                  className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-red-600 hover:bg-red-50 transition-colors"
                  title="Leave Table"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Tab navigation */}
            <div className="flex border-b border-gray-100 text-sm font-semibold bg-[#F9FAFB]">
              <button
                onClick={() => setActiveTab('menu')}
                className={`flex-1 py-3 text-center transition-colors relative ${activeTab === 'menu' ? 'text-blue-600' : 'text-gray-500'}`}
              >
                Browse Menu
                {activeTab === 'menu' && (
                  <motion.div layoutId="tabLine" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
                )}
              </button>
              <button
                onClick={() => setActiveTab('orders')}
                className={`flex-1 py-3 text-center transition-colors relative ${activeTab === 'orders' ? 'text-blue-600' : 'text-gray-500'}`}
              >
                My Orders ({myOrders.length})
                {activeTab === 'orders' && (
                  <motion.div layoutId="tabLine" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
                )}
              </button>
            </div>

            {/* Main Tabs Container */}
            <div className="flex-1 overflow-y-auto pb-24">
              {activeTab === 'menu' ? (
                /* MENU TAB */
                <div className="p-4 space-y-4">
                  {/* Search box */}
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search appetizer, mains, beverages..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 text-xs rounded-xl p-3 outline-none focus:border-blue-500 pl-4 font-medium"
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery('')} className="absolute right-3 top-3 text-gray-400">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Horizontal Scroll categories */}
                  <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                    {uniqueCategories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors shadow-none cursor-pointer ${
                          selectedCategory === cat 
                            ? 'bg-blue-600 text-white' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Food Menu Items lists */}
                  <div className="space-y-4 pt-1">
                    <AnimatePresence mode="popLayout">
                      {filteredMenuItems.map((item) => (
                        <motion.div
                          key={item.id}
                          layout
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="flex gap-4 p-3 bg-white border border-gray-100 rounded-xl hover:border-gray-200 transition-all shadow-none"
                        >
                          <div className="relative w-20 h-20 bg-gray-50 rounded-lg overflow-hidden flex-shrink-0 border border-gray-100">
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 flex flex-col justify-between">
                            <div>
                              <div className="flex justify-between items-center">
                                <h4 className="text-xs font-bold text-gray-900 tracking-tight">{item.name}</h4>
                                <span className="text-xs font-bold text-gray-950 font-mono">₹{item.price}</span>
                              </div>
                              <p className="text-[10px] text-gray-400 mt-1 line-clamp-2 leading-relaxed">{item.description}</p>
                            </div>

                            {/* Add / Quantity Control */}
                            <div className="flex justify-between items-center mt-2">
                              <span className="text-[9px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">{item.category}</span>
                              
                              {getCartQuantityCount(item.id) > 0 ? (
                                <div className="flex items-center gap-2 border border-gray-100 rounded-full px-2 py-0.5 bg-gray-50">
                                  <button 
                                    onClick={() => modifyCartQuantity(item, -1)}
                                    className="p-1 text-gray-600 hover:text-black"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-xs font-bold font-mono min-w-[12px] text-center">
                                    {getCartQuantityCount(item.id)}
                                  </span>
                                  <button 
                                    onClick={() => modifyCartQuantity(item, 1)}
                                    className="p-1 text-gray-600 hover:text-black"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => modifyCartQuantity(item, 1)}
                                  className="border border-gray-200 text-gray-800 hover:text-blue-600 hover:border-blue-300 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 transition-colors"
                                >
                                  <Plus className="w-3 h-3" /> Add
                                </button>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              ) : (
                /* ORDERS LIST TAB */
                <div className="p-4 space-y-4">
                  {myOrders.length === 0 ? (
                    <div className="text-center py-16 px-4">
                      <div className="w-12 h-12 bg-gray-50 border border-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Clock className="w-5 h-5 text-gray-400" />
                      </div>
                      <h4 className="text-xs font-bold text-gray-700">No Orders Transmitted Yet</h4>
                      <p className="text-[10px] text-gray-400 mt-1 max-w-[200px] mx-auto">Items added to your cart will display state trackers here once submitted.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {myOrders.map((order, orderIdx) => {
                        // Class name according to cooking status
                        const statusColors = {
                          pending: 'bg-amber-100 text-amber-800 border-amber-200',
                          preparing: 'bg-blue-50 text-blue-700 border-blue-200',
                          cooked: 'bg-green-50 text-green-700 border-green-200',
                          delivered: 'bg-gray-100 text-gray-500 border-gray-200',
                        };

                        return (
                          <div key={order.id} className="border border-gray-100 rounded-xl p-4 space-y-3 shadow-none">
                            <div className="flex justify-between items-center border-b border-gray-50 pb-2">
                              <div>
                                <span className="text-[10px] font-bold text-gray-400 font-mono">ORDER #{orderIdx + 1}</span>
                                <span className="text-[9px] text-gray-400 font-mono block">
                                  {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 border rounded-full ${statusColors[order.status]}`}>
                                {order.status}
                              </span>
                            </div>

                            {/* Order items lists */}
                            <div className="space-y-1.5">
                              {order.items.map((it, idx) => (
                                <div key={idx} className="flex justify-between text-xs font-medium">
                                  <span className="text-gray-600">
                                    <strong className="text-gray-900 font-mono font-semibold">{it.quantity}x</strong> {it.name}
                                  </span>
                                  <span className="text-gray-400 font-mono">₹{it.price * it.quantity}</span>
                                </div>
                              ))}
                            </div>

                            <div className="flex justify-between text-xs font-bold text-gray-950 pt-2 border-t border-gray-50 font-mono">
                              <span>Subtotal</span>
                              <span>₹{order.subtotal}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Quick Dynamic Invite QR Block */}
                  <div className="bg-[#F9FAFB] border border-gray-200 rounded-xl p-4 flex flex-col items-center">
                    <div className="text-center mb-3">
                      <h4 className="text-xs font-bold">Add a Friend to Table</h4>
                      <p className="text-[10px] text-gray-500 leading-none mt-1">Scan this code to join order and split the bill</p>
                    </div>
                    <div className="bg-white p-2 border border-gray-100 rounded-lg shadow-sm mb-3">
                      <canvas ref={qrCanvasRef}></canvas>
                    </div>
                    <span className="text-[9px] font-mono select-all text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full cursor-pointer hover:bg-blue-100 transition-colors">
                      {activeSession.code}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Floating Basket Panel bar */}
            {totalCartCount > 0 && activeTab === 'menu' && (
              <motion.div 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="absolute bottom-4 left-4 right-4 bg-gray-950 text-white rounded-2xl p-4 flex items-center justify-between shadow-lg cursor-pointer hover:bg-black transition-colors z-20"
                onClick={() => setIsCartOpen(true)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center font-bold text-xs ring-2 ring-white">
                    {totalCartCount}
                  </div>
                  <div>
                    <h5 className="text-xs font-bold leading-none">View Order Basket</h5>
                    <p className="text-[9px] text-gray-400 mt-1 leading-none font-mono">Subtotal: ₹{cartSubtotal}</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-400" />
              </motion.div>
            )}

            {/* SLIDEOUT BASKET DRAWER */}
            <AnimatePresence>
              {isCartOpen && (
                <>
                  {/* Backdrop */}
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.4 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setIsCartOpen(false)}
                    className="absolute inset-0 bg-black z-30"
                  />
                  {/* Cart modal drawer */}
                  <motion.div 
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                    className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl border-t border-gray-200 shadow-2xl z-40 max-h-[80%] flex flex-col pt-4"
                  >
                    <div className="px-5 pb-4 border-b border-gray-100 flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-blue-600" />
                        <h4 className="text-sm font-bold text-gray-900">Your Fresh Order</h4>
                      </div>
                      <button 
                        onClick={() => setIsCartOpen(false)}
                        className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-4">
                      {cart.map((c) => (
                        <div key={c.item.id} className="flex justify-between items-center">
                          <div>
                            <h5 className="text-xs font-bold">{c.item.name}</h5>
                            <span className="text-[10px] text-gray-400 font-mono">₹{c.item.price} each</span>
                          </div>

                          <div className="flex items-center gap-2 border border-gray-100 rounded-full px-2 py-0.5 bg-gray-50">
                            <button 
                              onClick={() => modifyCartQuantity(c.item, -1)}
                              className="p-1 text-gray-600 hover:text-black"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold font-mono min-w-[12px] text-center">
                              {c.quantity}
                            </span>
                            <button 
                              onClick={() => modifyCartQuantity(c.item, 1)}
                              className="p-1 text-gray-600 hover:text-black"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="p-5 border-t border-gray-100 bg-[#F9FAFB] space-y-4 rounded-b-t">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase">WhatsApp Number for Receipt</label>
                        <input
                          type="text"
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value)}
                          placeholder="e.g. 9876543210"
                          className="w-full bg-white border border-gray-200 rounded-lg p-2.5 text-xs outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="flex justify-between items-center text-sm font-bold font-mono text-gray-950">
                        <span>Total Checkout</span>
                        <span>₹{cartSubtotal}</span>
                      </div>
                      <button
                        onClick={handleSubmitOrder}
                        className="w-full bg-blue-600 text-white font-semibold py-3.5 rounded-xl text-center hover:bg-blue-700 shadow-sm transition-colors cursor-pointer text-xs uppercase tracking-wider"
                      >
                        Transmit Order to Kitchen
                      </button>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            {/* DRUM-ROLL INVITATION MODAL */}
            <AnimatePresence>
              {isShareOpen && (
                <>
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.4 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setIsShareOpen(false)}
                    className="absolute inset-0 bg-black z-30"
                  />
                  <motion.div 
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="absolute inset-x-6 top-1/4 bg-white border border-gray-100 rounded-3xl p-6 shadow-2xl z-40 text-center space-y-4"
                  >
                    <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto">
                      <QrCode className="w-5 h-5" />
                    </div>

                    <div>
                      <h4 className="text-sm font-bold tracking-tight">Invite Companions</h4>
                      <p className="text-xs text-gray-400 mt-1">Let friends scan this secure table session link to add and split live orders.</p>
                    </div>

                    <div className="bg-gray-100 py-3 px-4 rounded-xl text-xs select-all text-gray-500 font-mono break-all border border-gray-100 leading-tight">
                      {joinUrl}
                    </div>

                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(joinUrl);
                        alert('Copied secure join table URL to clipboard!');
                        setIsShareOpen(false);
                      }}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-xs transition-colors shadow-sm"
                    >
                      Copy Link
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
