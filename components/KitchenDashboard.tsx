'use client';

import React, { useEffect, useState, useRef } from 'react';
import { 
  collection, 
  onSnapshot, 
  doc, 
  updateDoc, 
  query, 
  where 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Order, Table } from './GuestView';
import { 
  Play, 
  Bell, 
  ChefHat, 
  Check, 
  Truck, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  MapPin 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function KitchenDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  
  // Track previous count to trigger beeps on new orders
  const prevCountRef = useRef<number>(0);

  // Play generic synthesized synth sound safely
  const playAlertSound = () => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(587.33, ctx.currentTime); // D5 frequency
      oscillator.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5 frequency
      
      gainNode.gain.setValueAtTime(0.12, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      
      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.4);
    } catch (_) {
      // AudioContext could be suspended on user interaction lock
    }
  };

  // Monitor live tables to resolve table names in cards
  useEffect(() => {
    const unsubTables = onSnapshot(collection(db, 'tables'), (snap) => {
      const list: Table[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...d.data() } as Table);
      });
      setTables(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'tables');
    });
    return unsubTables;
  }, []);

  // Monitor active kitchen order tickets (exclude delivered status)
  useEffect(() => {
    const qO = query(collection(db, 'orders'), where('status', 'in', ['pending', 'preparing', 'cooked']));
    const unsubOrders = onSnapshot(qO, (snap) => {
      const list: Order[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...d.data() } as Order);
      });

      // Sort by creation time (FIFO order)
      list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      // Sound notification logic when order volume increases
      if (list.length > prevCountRef.current) {
        playAlertSound();
      }
      prevCountRef.current = list.length;
      setOrders(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'orders');
    });
    return unsubOrders;
  }, [soundEnabled]); // Added soundEnabled to resolve the effect hook warnings correctly

  // Table name lookup helper
  const getTableName = (id: string) => {
    return tables.find((t) => t.id === id)?.name || `Table ${id}`;
  };

  // Mutate order state helper
  const handleUpdateStatus = async (orderId: string, nextStatus: 'preparing' | 'cooked' | 'delivered') => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
      });
    } catch (e) {
      console.error('Failed to change order state: ', e);
    }
  };

  // Filter lists
  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const preparingOrders = orders.filter((o) => o.status === 'preparing');
  const cookedOrders = orders.filter((o) => o.status === 'cooked');

  return (
    <div id="kitchen-dashboard-root" className="flex-1 flex flex-col h-full bg-[#F9FAFB] text-[#111827]">
      {/* Visual Header */}
      <header className="px-8 py-5 border-b border-gray-200 bg-white flex justify-between items-center shadow-none">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center text-white">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Kitchen Order Management</h1>
            <p className="text-xs text-gray-500 mt-0.5">Real-time status synchronizer with guest guest views.</p>
          </div>
        </div>

        {/* Local synth control */}
        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold border rounded-lg transition-colors cursor-pointer ${
            soundEnabled 
              ? 'bg-blue-50 text-blue-700 border-blue-200' 
              : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
          }`}
        >
          {soundEnabled ? (
            <>
              <Volume2 className="w-4 h-4 text-blue-600 animate-bounce" /> Audio Notification Alert: ON
            </>
          ) : (
            <>
              <VolumeX className="w-4 h-4 text-gray-400" /> Audio Notification Alert: MUTED
            </>
          )}
        </button>
      </header>

      {/* Main Column Containers (3-Stage Kanban) */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6 p-8 overflow-y-auto">
        
        {/* COLUMN 1: PENDING TICKETS */}
        <div className="flex flex-col h-full rounded-2xl bg-gray-100 p-4 border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between mb-4 px-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-amber-500 rounded-full"></span>
              <h2 className="text-sm font-bold tracking-tight text-gray-950 uppercase">New Tickets</h2>
            </div>
            <span className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
              {pendingOrders.length} Left
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 no-scrollbar">
            <AnimatePresence mode="popLayout">
              {pendingOrders.map((order, oIdx) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                    <span className="text-xs font-bold text-gray-900 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" /> {getTableName(order.tableId)}
                    </span>
                    <span className="text-[10px] font-mono text-gray-400">
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="text-xs font-medium text-gray-700">
                        <strong className="text-gray-950 font-mono text-sm leading-none inline-block w-6 bg-gray-50 border border-gray-200 text-center rounded mr-2 p-0.5">
                          {it.quantity}
                        </strong> 
                        {it.name}
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => handleUpdateStatus(order.id, 'preparing')}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Start Preparing
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>

            {pendingOrders.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400">
                <ChefHat className="w-8 h-8 opacity-20 mb-2" />
                <p className="text-xs font-medium">No pending tickets.</p>
              </div>
            )}
          </div>
        </div>

        {/* COLUMN 2: COOKING / PREPARING */}
        <div className="flex flex-col h-full rounded-2xl bg-gray-100 p-4 border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between mb-4 px-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse"></span>
              <h2 className="text-sm font-bold tracking-tight text-gray-950 uppercase">Preparing</h2>
            </div>
            <span className="bg-blue-100 text-blue-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
              {preparingOrders.length} Cooking
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 no-scrollbar">
            <AnimatePresence mode="popLayout">
              {preparingOrders.map((order) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                    <span className="text-xs font-bold text-gray-900 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" /> {getTableName(order.tableId)}
                    </span>
                    <span className="text-[10px] font-mono text-gray-400">
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="text-xs font-medium text-gray-700">
                        <strong className="text-gray-950 font-mono text-sm leading-none inline-block w-6 bg-gray-50 border border-gray-200 text-center rounded mr-2 p-0.5">
                          {it.quantity}
                        </strong> 
                        {it.name}
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => handleUpdateStatus(order.id, 'cooked')}
                    className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4" /> Ready to Serve
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>

            {preparingOrders.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400">
                <ChefHat className="w-8 h-8 opacity-20 mb-2" />
                <p className="text-xs font-medium">No items on the stove.</p>
              </div>
            )}
          </div>
        </div>

        {/* COLUMN 3: COOKED / ON THE COUNTER */}
        <div className="flex flex-col h-full rounded-2xl bg-gray-100 p-4 border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between mb-4 px-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-green-500 rounded-full"></span>
              <h2 className="text-sm font-bold tracking-tight text-gray-950 uppercase">Ready on Counter</h2>
            </div>
            <span className="bg-green-100 text-green-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
              {cookedOrders.length} Done
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 no-scrollbar">
            <AnimatePresence mode="popLayout">
              {cookedOrders.map((order) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                    <span className="text-xs font-bold text-gray-900 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" /> {getTableName(order.tableId)}
                    </span>
                    <span className="text-[10px] font-mono text-gray-400">
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <div className="space-y-1.5 opacity-60 line-through">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="text-xs font-medium text-gray-600">
                        <strong>{it.quantity}x</strong> {it.name}
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => handleUpdateStatus(order.id, 'delivered')}
                    className="w-full bg-gray-900 hover:bg-black text-white font-bold py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Truck className="w-4 h-4" /> Log as Delivered
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>

            {cookedOrders.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400">
                <ChefHat className="w-8 h-8 opacity-20 mb-2" />
                <p className="text-xs font-medium">Counter is empty.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
