'use client';

import React, { useEffect, useState } from 'react';
import { 
  collection, 
  onSnapshot, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  getDocs,
  writeBatch 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { MenuItem, DEFAULT_MENU_ITEMS } from '../lib/menu-data';
import { Table, TableSession, Order } from './GuestView';
import QRCode from 'qrcode';
import { 
  Plus, 
  Layers, 
  RefreshCw, 
  X, 
  Lock, 
  Coins, 
  Tv, 
  ListTodo, 
  PieChart, 
  Activity, 
  CheckCircle2, 
  AlertCircle,
  Users,
  Utensils,
  Trash2,
  Edit2,
  UserCheck,
  PlusCircle,
  QrCode,
  Printer,
  Download,
  ExternalLink,
  Receipt,
  Percent,
  Calendar,
  Check,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ActivityLog {
  time: string;
  module: string;
  description: string;
  type: 'auth' | 'order' | 'secure' | 'system';
}

export default function AdminDashboard() {
  const [tables, setTables] = useState<Table[]>([]);
  const [sessions, setSessions] = useState<TableSession[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  const [adminSubTab, setAdminSubTab] = useState<'monitor' | 'settings'>('monitor');
  const [settingsTab, setSettingsTab] = useState<'menu' | 'tables' | 'staff' | 'billing' | 'whatsapp'>('menu');

  // Bills and General Inbound Billing Settings
  const [billsHistory, setBillsHistory] = useState<any[]>([]);
  const [adminGstNo, setAdminGstNo] = useState<string>('27AAACR1234F1Z5');
  const [adminDefaultGstRate, setAdminDefaultGstRate] = useState<number>(5);
  const [isSavingGst, setIsSavingGst] = useState<boolean>(false);
  const [selectedDateForBills, setSelectedDateForBills] = useState<string>(new Date().toISOString().substring(0, 10));

  // State for active Billing Calculator Modal
  const [selectedTableForBilling, setSelectedTableForBilling] = useState<{ table: Table; session: TableSession } | null>(null);
  const [billingGstEnabled, setBillingGstEnabled] = useState<boolean>(true);
  const [billingDiscountType, setBillingDiscountType] = useState<'percentage' | 'flat'>('percentage');
  const [billingDiscountValue, setBillingDiscountValue] = useState<number>(0);
  const [whatsappTarget, setWhatsappTarget] = useState<string>('');

  // Live dynamic lists loaded from database
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [staffMembers, setStaffMembers] = useState<any[]>([]);

  // Menu Form states
  const [showAddMenuModal, setShowAddMenuModal] = useState<boolean>(false);
  const [editingMenuItem, setEditingMenuItem] = useState<MenuItem | null>(null);
  const [menuName, setMenuName] = useState<string>('');
  const [menuDescription, setMenuDescription] = useState<string>('');
  const [menuPrice, setMenuPrice] = useState<number>(0);
  const [menuCategory, setMenuCategory] = useState<string>('Main Course');
  const [menuImage, setMenuImage] = useState<string>('');
  const [menuIsAvailable, setMenuIsAvailable] = useState<boolean>(true);

  // Table form states
  const [newTableName, setNewTableName] = useState<string>('');

  // Table QR modal states
  const [selectedTableForQr, setSelectedTableForQr] = useState<Table | null>(null);

  const qrRefCallback = (canvas: HTMLCanvasElement | null) => {
    if (canvas && selectedTableForQr) {
      const tableUrl = `${window.location.origin}?table=${selectedTableForQr.id}`;
      QRCode.toCanvas(canvas, tableUrl, {
        width: 240,
        margin: 1,
        color: {
          dark: '#111827',
          light: '#ffffff'
        }
      }, (err) => {
        if (err) console.error(err);
      });
    }
  };

  // Staff form states
  const [newStaffName, setNewStaffName] = useState<string>('');
  const [newStaffRole, setNewStaffRole] = useState<string>('Waiter');
  const [newStaffPin, setNewStaffPin] = useState<string>('');

  const [seedingStatus, setSeedingStatus] = useState<string>('');

  // 1. Listen live to tables, sessions, orders, menu, and staff
  useEffect(() => {
    const unsubTables = onSnapshot(collection(db, 'tables'), (snap) => {
      const list: Table[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...d.data() } as Table);
      });
      list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      setTables(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'tables');
    });

    const unsubSessions = onSnapshot(collection(db, 'sessions'), (snap) => {
      const list: TableSession[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...d.data() } as TableSession);
      });
      setSessions(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'sessions');
    });

    const unsubOrders = onSnapshot(collection(db, 'orders'), (snap) => {
      const list: Order[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...d.data() } as Order);
      });
      setOrders(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'orders');
    });

    const unsubMenu = onSnapshot(collection(db, 'menu'), (snap) => {
      const list: MenuItem[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...d.data() } as MenuItem);
      });
      setMenuItems(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'menu');
    });

    const unsubStaff = onSnapshot(collection(db, 'staff'), (snap) => {
      const list: any[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...d.data() });
      });
      setStaffMembers(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'staff');
    });

    const unsubBillingSettings = onSnapshot(doc(db, 'settings', 'billing'), (docSnap) => {
      if (docSnap.exists()) {
        const val = docSnap.data();
        if (val.gstNumber) {
          setAdminGstNo(val.gstNumber);
        }
        if (typeof val.defaultGstRate === 'number') {
          setAdminDefaultGstRate(val.defaultGstRate);
        }
      }
    }, (error) => {
      console.warn('Billing settings loaded from defaults', error);
    });

    const unsubBills = onSnapshot(collection(db, 'bills'), (snap) => {
      const list: any[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...d.data() });
      });
      list.sort((a, b) => (b.createdAtStr || '').localeCompare(a.createdAtStr || ''));
      setBillsHistory(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'bills');
    });

    // Seed default activity logs
    setActivityLogs([
      { time: '14:22:01', module: 'AUTH', description: 'New device joined Table 04 session via Dynamic QR.', type: 'auth' },
      { time: '14:21:55', module: 'ORDER', description: 'Table 04: Order #9102 placed (2x Butter Chicken, 4x Garlic Naan)', type: 'order' },
      { time: '14:20:44', module: 'SECURE', description: 'Table 12 session locked for billing settlement.', type: 'secure' },
      { time: '14:18:12', module: 'SYSTEM', description: 'Database and system engine initialized successfully.', type: 'system' }
    ]);

    return () => {
      unsubTables();
      unsubSessions();
      unsubOrders();
      unsubMenu();
      unsubStaff();
      unsubBillingSettings();
      unsubBills();
    };
  }, []);

  // Post audit system log helper
  const logActivity = (module: string, description: string, type: 'auth' | 'order' | 'secure' | 'system') => {
    const logsTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setActivityLogs((prev) => [
      { time: logsTime, module, description, type },
      ...prev.slice(0, 10)
    ]);
  };

  // Seed standard database defaults (Tables, Menu Catalog, and Staff)
  const seedDefaultCollections = async () => {
    setSeedingStatus('Seeding collections, please wait...');
    try {
      const batch = writeBatch(db);

      // Seed Default Dining Tables (6 tables)
      const seedTables = [
        { id: 't1', name: 'Table 01' },
        { id: 't2', name: 'Table 02' },
        { id: 't3', name: 'Table 03' },
        { id: 't4', name: 'Table 04' },
        { id: 't5', name: 'Table 05' },
        { id: 't12', name: 'Table 12' }
      ];

      for (const table of seedTables) {
        batch.set(doc(db, 'tables', table.id), {
          name: table.name,
          activeSessionId: ''
        });
      }

      // Seed Default Menus
      for (const item of DEFAULT_MENU_ITEMS) {
        batch.set(doc(db, 'menu', item.id), item);
      }

      // Seed Default Staff
      const seedStaff = [
        { id: 's1', name: 'Rahul Sharma', role: 'Admin', pin: '1234' },
        { id: 's2', name: 'Priya Patel', role: 'Chef Head', pin: '4321' },
        { id: 's3', name: 'Amit Kumar', role: 'Waiter', pin: '5555' }
      ];

      for (const st of seedStaff) {
        batch.set(doc(db, 'staff', st.id), {
          id: st.id,
          name: st.name,
          role: st.role,
          pin: st.pin,
          createdAt: new Date().toISOString()
        });
      }

      await batch.commit();
      setSeedingStatus('Seeding successful! Tables, menu, and staff profiles are fully populated.');
      logActivity('SYSTEM', 'Default database collections (tables, menu, staff) seeded successfully.', 'system');
      setTimeout(() => setSeedingStatus(''), 4000);
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, 'batch-seed-admin');
      setSeedingStatus('Seeding tables/menu/staff failed.');
    }
  };

  // 2. Dynamic Menu Management Actions
  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuName.trim() || menuPrice <= 0) {
      alert('Please enter a valid Name and Price.');
      return;
    }

    const itemId = editingMenuItem ? editingMenuItem.id : 'm_' + Date.now();
    const payload: MenuItem = {
      id: itemId,
      name: menuName.trim(),
      description: menuDescription.trim() || 'No description provided.',
      price: Number(menuPrice),
      category: menuCategory,
      image: menuImage.trim() || `https://picsum.photos/seed/${itemId}/300/200`,
      isAvailable: menuIsAvailable
    };

    try {
      await setDoc(doc(db, 'menu', itemId), payload);
      logActivity('SYSTEM', `${editingMenuItem ? 'Updated' : 'Added'} menu item "${menuName.trim()}".`, 'system');
      
      // Reset form
      setMenuName('');
      setMenuDescription('');
      setMenuPrice(0);
      setMenuCategory('Main Course');
      setMenuImage('');
      setMenuIsAvailable(true);
      setEditingMenuItem(null);
      setShowAddMenuModal(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `menu/${itemId}`);
    }
  };

  const handleEditMenuItem = (item: MenuItem) => {
    setEditingMenuItem(item);
    setMenuName(item.name);
    setMenuDescription(item.description);
    setMenuPrice(item.price);
    setMenuCategory(item.category);
    setMenuImage(item.image);
    setMenuIsAvailable(item.isAvailable);
    setShowAddMenuModal(true);
  };

  const handleDeleteMenuItem = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}" from the menu?`)) return;
    try {
      await deleteDoc(doc(db, 'menu', id));
      logActivity('SYSTEM', `Deleted menu item "${name}".`, 'system');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `menu/${id}`);
    }
  };

  // 3. Dynamic Table Management Actions
  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableName.trim()) return;

    // Check if table name is already taken (case-insensitive)
    const isTaken = tables.some(t => t.name.toLowerCase() === newTableName.trim().toLowerCase());
    if (isTaken) {
      alert('A table with this name already exists.');
      return;
    }

    const tableId = 't_' + Date.now();
    try {
      await setDoc(doc(db, 'tables', tableId), {
        name: newTableName.trim(),
        activeSessionId: ''
      });
      logActivity('SYSTEM', `Created new table "${newTableName.trim()}".`, 'system');
      setNewTableName('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tables/${tableId}`);
    }
  };

  const handleDeleteTable = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
      await deleteDoc(doc(db, 'tables', id));
      logActivity('SYSTEM', `Deleted dining table "${name}".`, 'system');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tables/${id}`);
    }
  };

  // 4. Dynamic Staff Account Actions
  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffPin.trim()) {
      alert('Staff name and login PIN are required.');
      return;
    }
    if (newStaffPin.trim().length !== 4 || isNaN(Number(newStaffPin))) {
      alert('Staff PIN must be exactly a 4-digit number.');
      return;
    }

    const staffId = 's_' + Date.now();
    try {
      await setDoc(doc(db, 'staff', staffId), {
        id: staffId,
        name: newStaffName.trim(),
        role: newStaffRole,
        pin: newStaffPin.trim(),
        createdAt: new Date().toISOString()
      });
      logActivity('SYSTEM', `Staff registered: "${newStaffName.trim()}" as ${newStaffRole}.`, 'system');
      
      setNewStaffName('');
      setNewStaffRole('Waiter');
      setNewStaffPin('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `staff/${staffId}`);
    }
  };

  const handleDeleteStaff = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete staff profile for "${name}"?`)) return;
    try {
      await deleteDoc(doc(db, 'staff', id));
      logActivity('SYSTEM', `Staff registered profile deleted: "${name}".`, 'system');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `staff/${id}`);
    }
  };

  // Activate / Open a new table session
  const handleOpenSession = async (tableId: string) => {
    let dummySessionId = 'temp';
    try {
      const textCode = Math.floor(100000 + Math.random() * 900000).toString(); // e.g. "581290" type code
      const displayCode = `${textCode.substring(0, 3)}-${textCode.substring(3)}`; // e.g. "581-290"

      const newSessionRef = doc(collection(db, 'sessions'));
      dummySessionId = newSessionRef.id;
      const sessionPayload: TableSession = {
        id: newSessionRef.id,
        tableId,
        code: displayCode,
        status: 'active',
        createdAt: new Date().toISOString(),
        joinedDevices: []
      };

      // Set session and update table
      await setDoc(newSessionRef, sessionPayload);
      await updateDoc(doc(db, 'tables', tableId), {
        activeSessionId: newSessionRef.id
      });

      logActivity('AUTH', `Opened session on table ${tableId}. Code: ${displayCode}`, 'auth');
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `sessions/${dummySessionId}`);
    }
  };

  // Terminate / Close table session and clear bindings (Print bill)
  const handleCloseSession = async (sessionId: string, tableId: string) => {
    try {
      // Mark session as closed, which automatically logs guests out
      await updateDoc(doc(db, 'sessions', sessionId), {
        status: 'closed'
      });

      // Clear table's active session linkage
      await updateDoc(doc(db, 'tables', tableId), {
        activeSessionId: ''
      });

      // Optionally erase active orders of that session
      const getSessionOrders = orders.filter((o) => o.sessionId === sessionId);
      for (const ord of getSessionOrders) {
        await updateDoc(doc(db, 'orders', ord.id), {
          status: 'delivered' // or settle
        });
      }

      logActivity('SECURE', `Settled bill and closed session for table ${tableId}.`, 'secure');
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `sessions/${sessionId}`);
    }
  };

  // Real bill printer layout compiler
  const triggerBillPrint = (bill: any) => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const itemRows = bill.items.map((item: any) => `
        <tr>
          <td style="padding: 6px 0; text-align: left;">${item.name} x ${item.quantity}</td>
          <td style="padding: 6px 0; text-align: right;">₹${item.subtotal}</td>
        </tr>
      `).join('');

      printWindow.document.write(`
        <html>
          <head>
            <title>Receipt - ${bill.id}</title>
            <style>
              body {
                font-family: 'Courier New', Courier, monospace;
                width: 280px;
                margin: 0 auto;
                padding: 20px 10px;
                color: #000;
                background-color: #fff;
              }
              .text-center { text-align: center; }
              .text-right { text-align: right; }
              .divider { border-top: 1px dashed #000; margin: 10px 0; }
              .header { margin-bottom: 15px; }
              .logo { font-size: 20px; font-weight: bold; margin-bottom: 5px; }
              table { width: 100%; border-collapse: collapse; font-size: 13px; }
              .summary-table td { padding: 4px 0; }
              .footer { margin-top: 20px; font-size: 11px; text-align: center; }
            </style>
          </head>
          <body>
            <div class="header text-center">
              <div class="logo">QR DINE RESTAURANT</div>
              <div style="font-size: 12px; margin-bottom: 4px;">LIVE COUTURE DINE-IN SERVICE</div>
              <div style="font-size: 11px;">Date & Time: ${new Date(bill.createdAtStr).toLocaleString()}</div>
            </div>

            <div class="divider"></div>

            <div style="font-size: 12px; margin-bottom: 10px; line-height: 1.4;">
              <div><strong>Invoice:</strong> ${bill.id}</div>
              <div><strong>Table:</strong> ${bill.tableName}</div>
              <div><strong>Session Code:</strong> ${bill.sessionCode}</div>
              ${bill.gstNo ? `<div><strong>GSTIN:</strong> ${bill.gstNo}</div>` : ''}
            </div>

            <div class="divider"></div>

            <table>
              <thead>
                <tr>
                  <th style="text-align: left; padding-bottom: 6px;">Item</th>
                  <th style="text-align: right; padding-bottom: 6px;">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${itemRows}
              </tbody>
            </table>

            <div class="divider"></div>

            <table class="summary-table">
              <tr>
                <td>Subtotal:</td>
                <td class="text-right">₹${bill.subtotal}</td>
              </tr>
              ${bill.discountAmount > 0 ? `
              <tr>
                <td>Discount (${bill.discountType === 'percentage' ? bill.discountValue + '%' : 'Flat'}):</td>
                <td class="text-right">-₹${bill.discountAmount}</td>
              </tr>
              ` : ''}
              ${bill.gstEnabled && bill.gstAmount > 0 ? `
              <tr>
                <td>GST (${bill.gstRate}%):</td>
                <td class="text-right">₹${bill.gstAmount}</td>
              </tr>
              ` : ''}
              <tr style="font-weight: bold; font-size: 14px;">
                <td style="padding-top: 8px;">GRAND TOTAL:</td>
                <td class="text-right" style="padding-top: 8px;">₹${bill.grandTotal}</td>
              </tr>
            </table>

            <div class="divider"></div>

            <div class="footer">
              <p style="margin: 0 0 5px 0; font-weight: bold;">Thank You for Dining with Us!</p>
              <p style="margin: 0;">Visit Again • Settle Your Bill Securely</p>
            </div>

            <script>
              window.onload = function() {
                window.print();
              }
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  // Create Bill record in database and clear dynamic table locks
  const handleCreateAndSaveBill = async (
    sessionId: string,
    tableId: string,
    subtotal: number,
    gstEnabled: boolean,
    discountType: 'percentage' | 'flat',
    discountValue: number,
    customGstRate: number
  ) => {
    try {
      const table = tables.find(t => t.id === tableId);
      const tableName = table ? table.name : `Table ${tableId}`;
      const session = sessions.find(s => s.id === sessionId);
      const sessionCode = session ? session.code : 'N/A';

      // 1. Calculate discount
      let discountAmount = 0;
      if (discountType === 'percentage') {
        discountAmount = Math.round((subtotal * discountValue) / 100);
      } else {
        discountAmount = Math.min(discountValue, subtotal);
      }

      const rawSubtotalAfterDiscount = Math.max(0, subtotal - discountAmount);

      // 2. Calculate GST
      const gstRate = gstEnabled ? customGstRate : 0;
      const gstAmount = Math.round((rawSubtotalAfterDiscount * gstRate) / 100);

      const grandTotal = rawSubtotalAfterDiscount + gstAmount;

      // 3. Extract items ordered in this session
      const tableOrders = orders.filter(o => o.sessionId === sessionId);
      const itemsList: any[] = [];
      tableOrders.forEach(o => {
        if (o.items && Array.isArray(o.items)) {
          o.items.forEach(item => {
            const existingItem = itemsList.find(i => i.name === item.name);
            if (existingItem) {
              existingItem.quantity += item.quantity || 1;
              existingItem.subtotal += (item.price * (item.quantity || 1));
            } else {
              itemsList.push({
                name: item.name,
                price: item.price,
                quantity: item.quantity || 1,
                subtotal: item.price * (item.quantity || 1)
              });
            }
          });
        }
      });

      // 4. Form invoice id
      const formattedDate = new Date();
      const dateStr = formattedDate.toISOString().substring(0, 10); // YYYY-MM-DD
      const randHex = Math.floor(1000 + Math.random() * 9000); // 4-digit ID
      const billId = `INV-${dateStr.replace(/-/g, '')}-${randHex}`;

      // 5. Gather billing payload
      const billPayload = {
        id: billId,
        tableId,
        tableName,
        sessionId,
        sessionCode,
        subtotal,
        discountType,
        discountValue,
        discountAmount,
        gstEnabled,
        gstRate,
        gstAmount,
        gstNo: adminGstNo,
        grandTotal,
        createdAtStr: formattedDate.toISOString(),
        dateStr,
        items: itemsList
      };

      // 6. Save bill to Firestore
      await setDoc(doc(db, 'bills', billId), billPayload);

      // 7. Transition order statuses and close session
      await updateDoc(doc(db, 'sessions', sessionId), {
        status: 'closed'
      });

      await updateDoc(doc(db, 'tables', tableId), {
        activeSessionId: ''
      });

      for (const ord of tableOrders) {
        await updateDoc(doc(db, 'orders', ord.id), {
          status: 'delivered'
        });
      }

      logActivity('SECURE', `Generated ${billId} for ${tableName}. Grand Total: ₹${grandTotal}`, 'secure');

      // 8. Trigger printing
      triggerBillPrint(billPayload);

      // WhatsApp sending
      if (whatsappTarget.trim()) {
        try {
          const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || '';
          await fetch(`${apiBaseUrl}/api/send-bill`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              phone: whatsappTarget,
              bill: billPayload
            })
          });
          logActivity('SECURE', `Sent WhatsApp receipt to ${whatsappTarget} for ${billId}.`, 'secure');
        } catch (e) {
          console.error("Failed to send WhatsApp bill:", e);
          logActivity('SECURE', `Failed to send WhatsApp receipt: ${e}`, 'secure');
        }
      }

      // Reset modal state
      setSelectedTableForBilling(null);
      setWhatsappTarget('');
      setBillingGstEnabled(true);
      setBillingDiscountValue(0);
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `bills/new`);
    }
  };

  // Save General GST settings
  const handleSaveBillingSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingGst(true);
    try {
      await setDoc(doc(db, 'settings', 'billing'), {
        gstNumber: adminGstNo.trim(),
        defaultGstRate: Number(adminDefaultGstRate),
        updatedAt: new Date().toISOString()
      }, { merge: true });
      logActivity('SYSTEM', `Saved live GST: ${adminGstNo.trim()} at ${adminDefaultGstRate}%`, 'system');
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, 'settings/billing');
    } finally {
      setIsSavingGst(false);
    }
  };

  // Print high-quality table QR signage card
  const handlePrintSignage = () => {
    if (!selectedTableForQr) return;
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const qrDataUrl = (document.getElementById('table-qr-canvas') as HTMLCanvasElement)?.toDataURL('image/png') || '';
      
      printWindow.document.write(`
        <html>
          <head>
            <title>Print Signage - ${selectedTableForQr.name}</title>
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                display: flex;
                align-items: center;
                justify-content: center;
                height: 100vh;
                margin: 0;
                background-color: #ffffff;
              }
              .card {
                background: white;
                border-radius: 24px;
                padding: 40px;
                width: 380px;
                text-align: center;
                border: 2px solid #e5e7eb;
              }
              .logo {
                font-size: 24px;
                font-weight: 800;
                color: #111827;
                letter-spacing: -0.05em;
                margin-bottom: 24px;
                display: flex;
                justify-content: center;
                align-items: center;
                gap: 8px;
              }
              .qr-frame {
                background: #fafafa;
                border: 1px solid #f3f4f6;
                border-radius: 16px;
                padding: 24px;
                display: inline-block;
                margin-bottom: 24px;
              }
              .qr-image {
                display: block;
                width: 240px;
                height: 240px;
              }
              .heading {
                font-size: 28px;
                font-weight: 800;
                color: #111827;
                margin: 0 0 8px 0;
                letter-spacing: -0.02em;
              }
              .subheading {
                font-size: 14px;
                color: #4b5563;
                margin: 0 0 24px 0;
                line-height: 1.5;
              }
              .steps {
                text-align: left;
                background: #f9fafb;
                border-radius: 12px;
                padding: 16px;
                margin-bottom: 24px;
              }
              .step {
                font-size: 12px;
                color: #374151;
                margin-bottom: 8px;
                display: flex;
                align-items: center;
                gap: 8px;
              }
              .step:last-child {
                margin-bottom: 0;
              }
              .step-num {
                width: 18px;
                height: 18px;
                background: #111827;
                color: white;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 10px;
                font-weight: bold;
              }
              .footer-text {
                font-size: 11px;
                color: #9ca3af;
                text-transform: uppercase;
                letter-spacing: 0.1em;
                font-weight: 700;
              }
              @media print {
                body {
                  background: white;
                }
                .card {
                  box-shadow: none;
                  border: none;
                  width: 100%;
                  max-width: 450px;
                  margin: auto;
                }
              }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="logo">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: #2563eb;"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><path d="M7 7h1v1H7z"/><path d="M16 7h1v1H16z"/><path d="M7 16h1v1H7z"/><path d="M12 12h1v1H12z"/><path d="M12 7h1v1H12z"/><path d="M7 12h1v1H7z"/><path d="M12 16h1v1H12z"/><path d="M16 12h1v1H16z"/><path d="M16 16h1v1H16z"/></svg>
                <span>QR Dine</span>
              </div>
              <h1 class="heading">${selectedTableForQr.name}</h1>
              <p class="subheading">Scan to browse menu, order culinary dishes, and settle your bill instantly.</p>
              
              <div class="qr-frame">
                <img src="${qrDataUrl}" class="qr-image" />
              </div>

              <div class="steps">
                <div class="step"><div class="step-num">1</div> <span>Scan QR Code with your smartphone camera</span></div>
                <div class="step"><div class="step-num">2</div> <span>Enter table session code shown on staff monitor</span></div>
                <div class="step"><div class="step-num">3</div> <span>Select delicious items, order and enjoy your meal!</span></div>
              </div>

              <div class="footer-text">Powered by QR Dine Secure Network</div>
            </div>
            <script>
              window.onload = function() {
                window.print();
              }
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  // Download QR signage image
  const handleDownloadSignage = () => {
    if (!selectedTableForQr) return;
    const canvas = document.getElementById('table-qr-canvas') as HTMLCanvasElement;
    if (canvas) {
      const link = document.createElement('a');
      link.download = `QR_Dine_Signage_${selectedTableForQr.name.replace(/\s+/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    }
  };

  // Calculate stats
  const activeTablesCount = tables.filter((t) => t.activeSessionId).length;
  const inactiveTablesCount = tables.length - activeTablesCount;

  // Helper renderers for dynamic settings tabs
  const renderMenuSettings = () => {
    return (
      <div className="space-y-4">
        {menuItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed border-gray-200 rounded-2xl bg-[#FAFCFC]">
            <Utensils className="w-12 h-12 text-gray-300 mb-2" />
            <p className="text-sm font-semibold text-gray-600">No food items added yet</p>
            <p className="text-xs text-gray-400 mt-1 mb-4">Click &quot;Seed Tables &amp; Menu&quot; in top bar, or add custom foods dynamically here.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {menuItems.map((item) => (
              <div key={item.id} className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-sm flex flex-col justify-between">
                <div className="relative h-40 bg-gray-100">
                  <img 
                    src={item.image} 
                    alt={item.name} 
                    className="w-full h-full object-cover" 
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/menuitem/300/200';
                    }}
                  />
                  <span className="absolute top-3 right-3 bg-[#111827] text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded-full">
                    {item.category}
                  </span>
                </div>
                
                <div className="p-4 space-y-2 flex-grow">
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-gray-900 text-sm leading-tight">{item.name}</h4>
                    <span className="font-bold text-blue-600 text-sm">₹{item.price}</span>
                  </div>
                  <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">{item.description}</p>
                </div>

                <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center">
                  <span className={`text-[10px] font-bold uppercase ${item.isAvailable ? 'text-green-700 bg-green-50 px-2 py-0.5 rounded' : 'text-red-700 bg-red-50 px-2 py-0.5 rounded'}`}>
                    {item.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                  
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleEditMenuItem(item)}
                      className="p-1.5 bg-white border border-gray-200 text-gray-600 hover:text-blue-600 hover:border-blue-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteMenuItem(item.id, item.name)}
                      className="p-1.5 bg-white border border-gray-200 text-gray-600 hover:text-red-600 hover:border-red-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderTableSettings = () => {
    return (
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* Left Side: Dynamic Addition Input Panel */}
        <div className="md:col-span-5 bg-[#FAFBFB] hover:bg-slate-50 transition-colors border border-gray-100 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-slate-700">
            <Tv className="w-4 h-4 text-blue-600" />
            <h4 className="text-xs font-bold uppercase tracking-wider font-sans">Dynamic Table Registrar</h4>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">Customize your dining layout dynamically. Newly added tables will appear across your monitors immediately and support QR guest scans.</p>
          
          <form onSubmit={handleAddTable} className="space-y-3 pt-2">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Table Name / Designation</label>
              <input
                type="text"
                value={newTableName}
                onChange={(e) => setNewTableName(e.target.value)}
                placeholder="e.g. Table 06, VIP Room, Counter A"
                required
                className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#111827] hover:bg-black text-white text-xs font-bold py-2 rounded-xl transition-colors cursor-pointer"
            >
              + Create Physical Table
            </button>
          </form>
        </div>

        {/* Right Side: Table Database Records Grid */}
        <div className="md:col-span-7 space-y-3">
          <h4 className="text-[10px] uppercase font-bold tracking-wider text-gray-400 font-sans">Current Seating Layout</h4>
          
          {tables.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-xs font-medium bg-gray-50 border rounded-xl">
              No tables registered. Add some tables to populate.
            </div>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {tables.map((t) => (
                <div key={t.id} className="flex justify-between items-center bg-white border border-gray-200 p-3.5 rounded-xl text-xs hover:border-gray-300 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="w-2.5 h-2.5 bg-blue-500 rounded-full flex-shrink-0"></span>
                    <span className="font-bold text-gray-800">{t.name}</span>
                    <span className={`text-[9px] uppercase px-1.5 py-0.2 rounded font-sans ${t.activeSessionId ? 'bg-green-100 text-green-700 font-bold' : 'bg-gray-100 text-gray-500'}`}>
                      {t.activeSessionId ? 'Active Session' : 'Ready'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setSelectedTableForQr(t)}
                      className="p-1.5 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
                      title="View Table Signage QR"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteTable(t.id, t.name)}
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderStaffSettings = () => {
    return (
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* Left Side: Register Staff Form */}
        <div className="md:col-span-5 bg-[#FAFBFB] border border-gray-100 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-slate-700">
            <UserCheck className="w-4 h-4 text-blue-600" />
            <h4 className="text-xs font-bold uppercase tracking-wider font-sans font-sans">Dynamic Staff Registrar</h4>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">Add profiles for waiter nodes, cashiers, kitchen heads, or managers. Give credentials like a 4-digit numeric login PIN to enforce system entries.</p>
          
          <form onSubmit={handleAddStaff} className="space-y-3 pt-2">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Human Full Name</label>
              <input
                type="text"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                required
                className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Corporate Role</label>
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="Admin">Admin / Manager</option>
                  <option value="Chef Head">Head Chef</option>
                  <option value="Kitchen Crew">Kitchen Crew</option>
                  <option value="Waiter">Waiter / Server</option>
                  <option value="Cashier">Cashier Desk</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">4-Digit PIN Code</label>
                <input
                  type="password"
                  maxLength={4}
                  value={newStaffPin}
                  onChange={(e) => setNewStaffPin(e.target.value)}
                  placeholder="e.g. 1234"
                  required
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-center font-bold tracking-widest focus:ring-1 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-[#111827] hover:bg-black text-white text-xs font-bold py-2 rounded-xl transition-colors cursor-pointer"
            >
              + Register Staff Account
            </button>
          </form>
        </div>

        {/* Right Side: Live Staff Directory Grid */}
        <div className="md:col-span-7 space-y-3">
          <h4 className="text-[10px] uppercase font-bold tracking-wider text-gray-400 font-sans">Staff Profiles Directory</h4>
          
          {staffMembers.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center border border-dashed rounded-xl bg-gray-50 text-gray-400 text-xs">
              <Users className="w-8 h-8 text-gray-300 mb-1" />
              <p>No staff profiles registered yet.</p>
              <p className="text-[10px] mt-0.5">Click &quot;Seed Tables &amp; Menu&quot; in top bar, or add staff dynamically on left.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[400px] overflow-y-auto pr-1">
              {staffMembers.map((sm) => (
                <div key={sm.id} className="flex justify-between items-center bg-white border border-gray-200 p-3.5 rounded-xl hover:border-gray-300 transition-all shadow-none">
                  <div>
                    <h5 className="font-bold text-gray-800 text-xs">{sm.name}</h5>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-bold uppercase tracking-wide font-sans">
                        {sm.role}
                      </span>
                      <span className="font-mono text-[10px] text-gray-400 tracking-widest bg-gray-50 px-1 py-0.2 rounded">
                        PIN: ****
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteStaff(sm.id, sm.name)}
                    className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

const WhatsAppSettings = () => {
    const [qr, setQr] = useState<string | null>(null);
    const [connected, setConnected] = useState<boolean>(false);

    useEffect(() => {
        const fetchStatus = async () => {
           try {
             const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || '';
             const [resQr, resStatus] = await Promise.all([
               fetch(`${apiBaseUrl}/api/wa-qr`).then(r => r.json()),
               fetch(`${apiBaseUrl}/status`).then(r => r.json())
             ]);
             setQr(resQr.qr);
             setConnected(resStatus.connected);
           } catch(e) { console.error("fetchStatus error", e); }
        };
        fetchStatus();
        const interval = setInterval(fetchStatus, 3000);
        return () => clearInterval(interval);
    }, []);

    const qrRef = React.useCallback((canvas: HTMLCanvasElement | null) => {
        if (canvas && qr) {
            QRCode.toCanvas(canvas, qr, { width: 300 });
        }
    }, [qr]);

    return (
        <div className="flex flex-col items-center justify-center p-8 bg-white border border-gray-100 rounded-2xl shadow-sm text-center">
            <h3 className="font-bold text-lg mb-4 text-slate-900">WhatsApp QR Login</h3>
            {connected ? (
                <div className="text-green-600 font-bold p-6 border-2 border-green-100 bg-green-50 rounded-2xl w-full max-w-sm">
                    ✅ WhatsApp is already connected!
                </div>
            ) : qr ? (
                <div className="flex flex-col items-center">
                  <p className="mb-4 text-slate-600 text-sm">Scan this QR code with WhatsApp to connect:</p>
                  <canvas ref={qrRef} className="border-4 border-slate-900 rounded-xl" />
                </div>
            ) : (
                <div className="text-slate-500 font-medium">Loading QR code...</div>
            )}
        </div>
    );
};

  const renderBillingSettings = () => {
    // Filter bills corresponding to the selectedDateForBills
    const selectedDateBills = billsHistory.filter((b) => b.dateStr === selectedDateForBills);
    
    // Tally stats
    const selectedDateSubtotalCombined = selectedDateBills.reduce((acc, b) => acc + (b.subtotal || 0), 0);
    const selectedDateDiscountCombined = selectedDateBills.reduce((acc, b) => acc + (b.discountAmount || 0), 0);
    const selectedDateGstCombined = selectedDateBills.reduce((acc, b) => acc + (b.gstAmount || 0), 0);
    const selectedDateTotalCombined = selectedDateBills.reduce((acc, b) => acc + (b.grandTotal || 0), 0);

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: GST Customization Panel */}
        <div className="lg:col-span-5 bg-[#FAFBFB] border border-gray-100 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-slate-700">
            <Receipt className="w-4 h-4 text-blue-600" />
            <h4 className="text-xs font-bold uppercase tracking-wider font-sans">Global GST & Invoice Setup</h4>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Specify your standard Goods and Services Tax (GST) identifier. This will be automatically referenced on active customer billing cards and permanently printed on thermal POS slips.
          </p>

          <form onSubmit={handleSaveBillingSettings} className="space-y-4 pt-2">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">
                GSTIN / GST Tax No.
              </label>
              <input
                type="text"
                value={adminGstNo}
                onChange={(e) => setAdminGstNo(e.target.value.toUpperCase())}
                placeholder="e.g. 27AAACR1234F1Z5"
                required
                className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">
                Default GST Rate (%)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={adminDefaultGstRate}
                  onChange={(e) => setAdminDefaultGstRate(Math.max(0, Number(e.target.value)))}
                  placeholder="5"
                  required
                  min="0"
                  max="100"
                  className="w-24 bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                />
                <span className="text-xs text-gray-500">% (Normally 5% for Food & Beverage)</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingGst}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-xs font-bold py-2.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
            >
              {isSavingGst ? 'Saving Setup...' : <span className="flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Save Configuration</span>}
            </button>
          </form>
        </div>

        {/* Right column: Dynamic Bill Ledger filtered date wise */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
            <div>
              <h4 className="text-[10px] uppercase font-bold tracking-wider text-gray-400 font-sans font-semibold">
                Date-wise Receipt Ledger
              </h4>
              <p className="text-[11px] text-gray-400 mt-0.5">Browse past invoices and sales stats day-by-day</p>
            </div>

            <div className="flex items-center gap-2 bg-white px-2.5 py-1 rounded-lg border border-gray-200">
              <Calendar className="w-3.5 h-3.5 text-gray-400 font-bold" />
              <input
                type="date"
                value={selectedDateForBills}
                onChange={(e) => setSelectedDateForBills(e.target.value)}
                className="bg-transparent border-none text-xs focus:outline-none text-slate-800 font-semibold"
              />
            </div>
          </div>

          {/* Quick Summary Cards (Bento-lite) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-gray-50 border border-gray-100 p-3 rounded-xl shadow-xs">
              <span className="text-[9px] uppercase tracking-wider text-gray-400 font-bold block">Invoices</span>
              <span className="font-bold text-slate-800 text-base">{selectedDateBills.length} pcs</span>
            </div>
            <div className="bg-gray-50 border border-gray-100 p-3 rounded-xl shadow-xs">
              <span className="text-[9px] uppercase tracking-wider text-gray-400 font-bold block">GST Saved</span>
              <span className="font-bold text-slate-800 text-base">₹{selectedDateGstCombined}</span>
            </div>
            <div className="bg-gray-50 border border-gray-100 p-3 rounded-xl shadow-xs">
              <span className="text-[9px] uppercase tracking-wider text-gray-400 font-bold block">Discounts</span>
              <span className="font-bold text-slate-800 text-base">₹{selectedDateDiscountCombined}</span>
            </div>
            <div className="bg-blue-50 border border-blue-100 p-3 rounded-xl shadow-xs">
              <span className="text-[9px] uppercase tracking-wider text-blue-500 font-bold block">Net Sales</span>
              <span className="font-black text-blue-700 text-base">₹{selectedDateTotalCombined}</span>
            </div>
          </div>

          {/* Invoices list container */}
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
            {selectedDateBills.length === 0 ? (
              <div className="p-12 text-center text-gray-400 text-xs font-semibold bg-gray-50/50 border border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center gap-1.5">
                <Receipt className="w-8 h-8 text-gray-300 stroke-[1.5]" />
                <span>No invoices matching {new Date(selectedDateForBills).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>
              </div>
            ) : (
              selectedDateBills.map((b) => (
                <div
                  key={b.id}
                  className="bg-white border border-gray-200 p-3 px-3.5 rounded-xl text-xs hover:border-gray-300 transition-colors flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-2xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded text-[10px]">
                        {b.id}
                      </span>
                      <span className="font-bold text-slate-700">{b.tableName}</span>
                    </div>
                    <p className="text-[10px] text-gray-400 font-mono">
                      Code: {b.sessionCode} • {new Date(b.createdAtStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    {/* Item list tooltips/inline text */}
                    <p className="text-[10px] text-gray-500 italic max-w-sm truncate">
                      {b.items?.map((it: any) => `${it.name} (${it.quantity})`).join(', ')}
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-end justify-between w-full sm:w-auto border-t sm:border-none pt-2 sm:pt-0 gap-2">
                    <div className="space-y-0.5 text-right">
                      <span className="text-[10px] text-gray-400 block sm:inline mr-1">Tally:</span>
                      <span className="font-bold text-slate-900 text-sm">₹{b.grandTotal}</span>
                    </div>
                    <button
                      onClick={() => triggerBillPrint(b)}
                      className="bg-white hover:bg-gray-50 text-slate-600 border border-gray-200 px-3 py-1 rounded-lg text-[10px] font-bold transition-all shadow-none cursor-pointer flex items-center gap-1"
                      title="Reprint POS thermal receipt"
                    >
                      <Printer className="w-3 h-3 text-gray-400" /> Print
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  };

  // Total active session revenue
  const totalOutstandingRevenue = orders
    .filter((o) => o.status !== 'delivered')
    .reduce((acc, o) => acc + o.subtotal, 0);

  return (
    <div id="admin-dashboard-root" className="flex-1 flex flex-col h-full bg-[#F9FAFB] text-[#111827] overflow-hidden">
      <main className="flex-1 flex flex-col p-8 gap-6 overflow-y-auto">
        
        {/* Dynamic Panel Header Controls */}
        <header className="flex justify-between items-center bg-white border border-gray-200 p-5 rounded-2xl">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Active Table Sessions Monitor</h1>
            <p className="text-xs text-gray-500 mt-1">Control active dine-in table access, generate QR pins, check guest counts, and finalize billing receipts.</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={seedDefaultCollections}
              className="bg-white border border-gray-200 text-gray-800 px-4 py-2 text-xs font-semibold rounded-lg hover:shadow-sm cursor-pointer transition-colors"
            >
              Seed Tables, Menu & Staff
            </button>
          </div>
        </header>

        {seedingStatus && (
          <div className="bg-blue-50 border border-blue-200 p-3 rounded-xl text-xs text-blue-700 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-500" />
            {seedingStatus}
          </div>
        )}

        {/* Navigation Tab Selector inside Admin */}
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setAdminSubTab('monitor')}
            className={`px-6 py-2.5 text-xs font-bold uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
              adminSubTab === 'monitor'
                ? 'border-blue-600 text-blue-600 font-sans'
                : 'border-transparent text-gray-400 hover:text-gray-600 font-sans'
            }`}
          >
            Live Monitor Dashboard
          </button>
          <button
            onClick={() => setAdminSubTab('settings')}
            className={`px-6 py-2.5 text-xs font-bold uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
              adminSubTab === 'settings'
                ? 'border-blue-600 text-blue-600 font-sans'
                : 'border-transparent text-gray-400 hover:text-gray-600 font-sans'
            }`}
          >
            Restaurant Settings Desk
          </button>
        </div>

        {adminSubTab === 'monitor' ? (
          <>
            {/* Quick Bento Stats Overview */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white border border-gray-200 p-5 rounded-2xl flex justify-between items-center shadow-sm">
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Active Tables</p>
                  <h2 className="text-2xl font-bold mt-1 text-gray-950">{activeTablesCount} / {tables.length}</h2>
                </div>
                <div className="w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center text-green-600">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-gray-200 p-5 rounded-2xl flex justify-between items-center shadow-sm">
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Live Table Revenue</p>
                  <h2 className="text-2xl font-bold mt-1 text-gray-950">₹{totalOutstandingRevenue}</h2>
                </div>
                <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600">
                  <Coins className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-gray-200 p-5 rounded-2xl flex justify-between items-center shadow-sm">
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Active Devices</p>
                  <h2 className="text-2xl font-bold mt-1 text-gray-950">
                    {sessions.filter(s => s.status === 'active').reduce((acc, s) => acc + (s.joinedDevices?.length || 0), 0)} Devices
                  </h2>
                </div>
                <div className="w-10 h-10 bg-purple-50 rounded-lg flex items-center justify-center text-purple-600">
                  <Activity className="w-5 h-5" />
                </div>
              </div>
            </section>

            {/* Table list grids */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <AnimatePresence mode="popLayout">
                {tables.map((t) => {
                  const activeSess = sessions.find((s) => s.id === t.activeSessionId && s.status === 'active');
                  
                  // Get current orders placed in this table session
                  const tableOrders = activeSess ? orders.filter((o) => o.sessionId === activeSess.id) : [];
                  const pendingBillAmount = tableOrders.reduce((acc, o) => acc + o.subtotal, 0);

                  if (activeSess) {
                    // Table is dynamic active! Display session stats & codes
                    return (
                      <motion.div
                        key={t.id}
                        layoutId={t.id}
                        className="bg-white border border-gray-200 p-5 rounded-2xl shadow-sm space-y-4 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex justify-between items-start">
                            <h3 className="font-bold text-base text-gray-950">{t.name}</h3>
                            <span className="bg-green-100 text-green-700 text-[9px] px-2 py-0.5 rounded font-bold uppercase">
                              Active
                            </span>
                          </div>

                          <div className="space-y-3 mt-4 text-xs">
                            <div className="flex justify-between items-center">
                              <span className="text-gray-400 font-medium">Session Code</span>
                              <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded tracking-widest text-sm">
                                {activeSess.code}
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-gray-400 font-medium">Connected Guests</span>
                              <div className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-ping"></span>
                                <span className="font-semibold text-gray-900">{activeSess.joinedDevices?.length || 1} Device(s)</span>
                              </div>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-gray-400 font-medium">Bill Subtotal</span>
                              <span className="font-bold text-slate-900 text-sm">₹{pendingBillAmount}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-gray-400 font-medium">Kitchen Tickets</span>
                              <span className="font-medium bg-gray-100 px-2 py-0.5 rounded text-gray-600">
                                {tableOrders.length} placed
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2">
                          <button
                            onClick={() => setSelectedTableForQr(t)}
                            className="w-full bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-bold py-2.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <QrCode className="w-3.5 h-3.5 text-gray-400" />
                            Table QR
                          </button>
                          <button
                            onClick={() => {
                              const tableOrders = orders.filter((o) => o.sessionId === activeSess.id);
                              const waNumbers = Array.from(new Set(tableOrders.map(o => o.whatsappNumber).filter(Boolean)));
                              setSelectedTableForBilling({ table: t, session: activeSess });
                              setBillingGstEnabled(true);
                              setBillingDiscountValue(0);
                              setBillingDiscountType('percentage');
                              if (waNumbers.length === 1) {
                                setWhatsappTarget(waNumbers[0] as string);
                              } else {
                                setWhatsappTarget('');
                              }
                            }}
                            className="w-full bg-[#111827] hover:bg-black text-white text-xs font-bold py-2.5 rounded-xl transition-colors cursor-pointer"
                          >
                            Close & Print Receipt
                          </button>
                        </div>
                      </motion.div>
                    );
                  } else {
                    // Table is inactive! Click to initialize dynamic access code
                    return (
                      <motion.div
                        key={t.id}
                        layoutId={t.id}
                        className="bg-white border text-gray-400 border-dashed border-gray-300 p-5 rounded-2xl flex flex-col justify-between h-[210px] bg-[#FAFBFB]"
                      >
                        <div className="flex justify-between items-start">
                          <h3 className="font-semibold text-base text-gray-500">{t.name}</h3>
                          <span className="bg-gray-100 text-gray-500 text-[9px] px-2 py-0.5 rounded font-bold uppercase font-sans">
                            Inactive
                          </span>
                        </div>

                        <div className="flex flex-col items-center justify-center py-6">
                          <p className="text-[11px] text-gray-400 text-center mb-3">No active guest session code generated.</p>
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleOpenSession(t.id)}
                              className="bg-white hover:bg-gray-50 text-blue-600 border border-gray-200 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-none cursor-pointer"
                            >
                              + Create Session
                            </button>
                            <button
                              onClick={() => setSelectedTableForQr(t)}
                              className="bg-white hover:bg-gray-50 text-gray-600 border border-gray-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-none cursor-pointer flex items-center gap-1"
                              title="Generate Physical QR Code"
                            >
                              <QrCode className="w-3.5 h-3.5 text-gray-400" />
                              QR
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  }
                })}
              </AnimatePresence>
            </div>

            {/* Real-time System Activities Logs */}
            <section className="bg-white border border-gray-200 rounded-2xl overflow-hidden mt-2">
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h2 className="font-bold text-xs tracking-wide uppercase text-gray-500 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-blue-600" /> Dining System Logs
                </h2>
                <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider">Real-Time Sync Active</span>
              </div>

              <div className="p-4 text-xs font-mono space-y-2 max-h-[190px] overflow-y-auto no-scrollbar">
                {activityLogs.map((log, idx) => {
                  const colors = {
                    auth: 'text-blue-600 bg-blue-50 border-blue-100',
                    order: 'text-green-600 bg-green-50 border-green-100',
                    secure: 'text-amber-600 bg-amber-50 border-amber-100',
                    system: 'text-gray-600 bg-gray-50 border-gray-100'
                  };

                  return (
                    <div key={idx} className="flex gap-4 p-1.5 border-b border-gray-50 hover:bg-gray-50">
                      <span className="text-gray-400 font-mono">[{log.time}]</span>
                      <span className={`px-2 py-0.2 rounded text-[10px] font-bold uppercase ${colors[log.type]}`}>
                        {log.module}
                      </span>
                      <span className="text-gray-600">{log.description}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          /* Settings management view panel */
          <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row gap-4 justify-between sm:items-center border-b border-gray-100 pb-4">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setSettingsTab('menu')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    settingsTab === 'menu'
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <Utensils className="w-3.5 h-3.5" /> Menu Catalog ({menuItems.length})
                </button>
                <button
                  onClick={() => setSettingsTab('tables')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    settingsTab === 'tables'
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <Tv className="w-3.5 h-3.5" /> Dining Seating Layout ({tables.length})
                </button>
                <button
                  onClick={() => setSettingsTab('staff')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    settingsTab === 'staff'
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" /> Staff Directory ({staffMembers.length})
                </button>
                <button
                  onClick={() => setSettingsTab('billing')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    settingsTab === 'billing'
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" /> Billing & GST ({billsHistory.length})
                </button>
                <button
                  onClick={() => setSettingsTab('whatsapp')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    settingsTab === 'whatsapp'
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" /> WhatsApp QR
                </button>
              </div>

              {settingsTab === 'menu' && (
                <button
                  onClick={() => {
                    setEditingMenuItem(null);
                    setMenuName('');
                    setMenuDescription('');
                    setMenuPrice(100);
                    setMenuCategory('Main Course');
                    setMenuImage('');
                    setMenuIsAvailable(true);
                    setShowAddMenuModal(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" /> Add Food Item
                </button>
              )}
            </div>

            {/* Sub content tabs */}
            {settingsTab === 'menu' && renderMenuSettings()}
            {settingsTab === 'tables' && renderTableSettings()}
            {settingsTab === 'staff' && renderStaffSettings()}
            {settingsTab === 'billing' && renderBillingSettings()}
            {settingsTab === 'whatsapp' && <WhatsAppSettings />}
          </div>
        )}

      </main>

      {/* Dynamic Slideover / Dialog overlay for custom MenuItem operations */}
      <AnimatePresence>
        {showAddMenuModal && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl max-w-md w-full border border-gray-100 overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="px-6 py-4.5 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <h3 className="font-bold text-gray-900 text-sm">
                  {editingMenuItem ? 'Edit Menu Food Item' : 'New Culinary Menu Item'}
                </h3>
                <button
                  onClick={() => {
                    setShowAddMenuModal(false);
                    setEditingMenuItem(null);
                  }}
                  className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddMenuItem} className="p-6 space-y-4 text-xs">
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Dish Title/Name</label>
                    <input
                      type="text"
                      required
                      value={menuName}
                      onChange={(e) => setMenuName(e.target.value)}
                      placeholder="e.g. Butter Naan, Paneer Lababdar"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Spiced Culinary Description</label>
                    <textarea
                      required
                      rows={3}
                      value={menuDescription}
                      onChange={(e) => setMenuDescription(e.target.value)}
                      placeholder="Description of ingredients, spice levels, presentation..."
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Price (INR ₹)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={menuPrice || ''}
                        onChange={(e) => setMenuPrice(Number(e.target.value))}
                        placeholder="Price e.g. 250"
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Catalog Category</label>
                      <select
                        value={menuCategory}
                        onChange={(e) => setMenuCategory(e.target.value)}
                        className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      >
                        <option value="Appetizers">Appetizers</option>
                        <option value="Main Course">Main Course</option>
                        <option value="Breads">Breads</option>
                        <option value="Beverages">Beverages</option>
                        <option value="Desserts">Desserts</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Image URL (Optional)</label>
                    <input
                      type="url"
                      value={menuImage}
                      onChange={(e) => setMenuImage(e.target.value)}
                      placeholder="Leave blank for auto fallback seed picture"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-gray-50">
                    <input
                      type="checkbox"
                      id="itemAvailableCheckbox"
                      checked={menuIsAvailable}
                      onChange={(e) => setMenuIsAvailable(e.target.checked)}
                      className="w-4 h-4 text-blue-600 border-gray-200 rounded focus:ring-blue-500 focus:outline-none cursor-pointer"
                    />
                    <label htmlFor="itemAvailableCheckbox" className="font-semibold text-gray-650 cursor-pointer">
                      Mark as instantly available for Ordering
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddMenuModal(false);
                      setEditingMenuItem(null);
                    }}
                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition"
                  >
                    {editingMenuItem ? 'Save Modifications' : 'Publish Dish'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {selectedTableForQr && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl max-w-sm w-full border border-gray-100 overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="px-6 py-4.5 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <div>
                  <h3 className="font-bold text-gray-900 text-sm">Table Ordering Signage Card</h3>
                  <p className="text-[10px] text-gray-400 font-sans mt-0.5">Physical card setup for dining tables</p>
                </div>
                <button
                  onClick={() => setSelectedTableForQr(null)}
                  className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal body */}
              <div className="p-6 flex flex-col items-center">
                
                {/* Physical card template mock */}
                <div className="w-full bg-[#111827] text-white rounded-2xl p-6 text-center border-4 border-slate-800 shadow-md flex flex-col items-center select-none">
                  <div className="flex items-center gap-2 justify-center mb-4">
                    <QrCode className="w-5 h-5 text-blue-500" />
                    <span className="font-bold text-sm tracking-tight text-white font-sans uppercase">QR Dine</span>
                  </div>
                  
                  <h3 className="font-black text-2xl tracking-normal text-white uppercase font-sans mb-1">{selectedTableForQr.name}</h3>
                  <p className="text-[10px] text-gray-400 max-w-xs mb-5">Scan to browse complete live culinary menu, place orders, and request bill settlement instantly from your phone!</p>
                  
                  {/* Canvas container with styling */}
                  <div className="bg-white p-3 rounded-2xl inline-block mb-5 border border-slate-700 shadow-inner">
                    <canvas 
                      id="table-qr-canvas" 
                      ref={qrRefCallback} 
                      className="block w-48 h-48"
                    />
                  </div>

                  <div className="w-full bg-[#1E293B] rounded-xl p-3.5 text-left text-[10px] space-y-1.5 text-gray-300">
                    <div className="flex items-center gap-2"><span className="w-4 h-4 bg-blue-600 font-bold rounded-full flex items-center justify-center text-[9px] text-white flex-shrink-0">1</span> <span>Scan QR Code with smartphone camera</span></div>
                    <div className="flex items-center gap-2"><span className="w-4 h-4 bg-blue-600 font-bold rounded-full flex items-center justify-center text-[9px] text-white flex-shrink-0">2</span> <span>Enter unique session code from monitor screen</span></div>
                    <div className="flex items-center gap-2"><span className="w-4 h-4 bg-blue-600 font-bold rounded-full flex items-center justify-center text-[9px] text-white flex-shrink-0">3</span> <span>Place food & drink tickets, request bill dynamically</span></div>
                  </div>

                  <div className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mt-4">Secure Dine-In Platform</div>
                </div>

                {/* Sub info */}
                <div className="mt-4 w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs text-slate-500 space-y-1">
                  <p className="font-semibold text-slate-700">Scan Destination Link:</p>
                  <p className="font-mono text-[9px] text-slate-400 break-all select-all flex items-center gap-1">
                    <ExternalLink className="w-3 h-3 flex-shrink-0" />
                    {typeof window !== 'undefined' ? `${window.location.origin}?table=${selectedTableForQr.id}` : ''}
                  </p>
                </div>

                {/* Buttons controls */}
                <div className="grid grid-cols-2 gap-3 mt-6 w-full">
                  <button
                    onClick={handleDownloadSignage}
                    className="flex items-center justify-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Download
                  </button>
                  <button
                    onClick={handlePrintSignage}
                    className="flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer"
                  >
                    <Printer className="w-4 h-4" /> Print Card
                  </button>
                </div>

              </div>

            </motion.div>
          </div>
        )}

        {selectedTableForBilling && (() => {
          const { table, session } = selectedTableForBilling;
          const tableOrders = orders.filter((o) => o.sessionId === session.id);
          const pendingBillAmount = tableOrders.reduce((acc, o) => acc + o.subtotal, 0);

          // Calculate current discount & GST estimates
          let calculatedDiscount = 0;
          if (billingDiscountType === 'percentage') {
            calculatedDiscount = Math.round((pendingBillAmount * billingDiscountValue) / 100);
          } else {
            calculatedDiscount = Math.min(billingDiscountValue, pendingBillAmount);
          }

          const amountAfterDiscount = Math.max(0, pendingBillAmount - calculatedDiscount);
          const activeGstRate = billingGstEnabled ? adminDefaultGstRate : 0;
          const calculatedGst = Math.round((amountAfterDiscount * activeGstRate) / 100);
          const finalGrandTotal = amountAfterDiscount + calculatedGst;

          return (
            <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-3xl max-w-lg w-full border border-gray-100 overflow-hidden shadow-2xl flex flex-col"
              >
                {/* Header */}
                <div className="px-6 py-4.5 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">
                      Billing POS Generator & Checkout
                    </h3>
                    <p className="text-[10px] text-gray-400 font-mono mt-0.5">
                      {table.name} • Session Code: {session.code}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedTableForBilling(null)}
                    className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-all cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Body Content */}
                <div className="p-6 space-y-4 text-xs overflow-y-auto max-h-[450px]">
                  {/* Ordered Itemized Ticket Breakdown */}
                  <div className="space-y-1.5 border border-gray-100 p-3 bg-gray-50/30 rounded-xl">
                    <span className="text-[9px] uppercase tracking-wider text-gray-400 font-extrabold font-sans">
                      Active Orders Summary
                    </span>
                    {tableOrders.length === 0 ? (
                      <p className="text-gray-400 italic text-[11px] py-1">No orders placed in this session yet.</p>
                    ) : (
                      <>
                        <div className="divide-y divide-gray-100 max-h-[140px] overflow-y-auto pr-1">
                          {(() => {
                            const flatItems: any[] = [];
                            tableOrders.forEach(o => {
                              if (o.items && Array.isArray(o.items)) {
                                o.items.forEach(it => {
                                  const matched = flatItems.find(x => x.name === it.name);
                                  if (matched) {
                                    matched.quantity += (it.quantity || 1);
                                    matched.subtotal += (it.price * (it.quantity || 1));
                                  } else {
                                    flatItems.push({
                                      name: it.name,
                                      price: it.price,
                                      quantity: it.quantity || 1,
                                      subtotal: it.price * (it.quantity || 1)
                                    });
                                  }
                                });
                              }
                            });
                            return flatItems.map((it, idx) => (
                              <div key={idx} className="flex justify-between items-center py-1.5 text-[11px]">
                                <span className="text-slate-700 font-medium">
                                  {it.name} <span className="text-gray-400 font-mono">x{it.quantity}</span>
                                </span>
                                <span className="font-bold text-slate-800">₹{it.subtotal}</span>
                              </div>
                            ));
                          })()}
                        </div>
                        {/* Show WhatsApp numbers found */}
                        <div className="mt-2 pt-2 border-t border-gray-100">
                          <span className="text-[9px] uppercase tracking-wider text-gray-500 font-bold block mb-1">WhatsApp Numbers:</span>
                          <div className="flex flex-wrap gap-1">
                            {Array.from(new Set(tableOrders.map(o => o.whatsappNumber).filter(Boolean))).map((wn, i) => (
                              <button
                                key={i}
                                onClick={() => setWhatsappTarget(wn as string)}
                                className="text-[10px] bg-green-100 text-green-800 px-2 py-0.5 rounded font-mono hover:bg-green-200 cursor-pointer"
                              >
                                {wn}
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Calculations Config Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* GST Opt-out & Display GST No. */}
                    <div className="space-y-2.5">
                      <span className="text-[9px] uppercase tracking-wider text-gray-400 font-extrabold font-sans block font-semibold">
                        Goods & Services Tax (GST)
                      </span>
                      <label className="flex items-center gap-2 cursor-pointer bg-slate-50 hover:bg-slate-100/70 p-2 py-2.5 border border-slate-100 rounded-xl transition-colors select-none">
                        <input
                          type="checkbox"
                          checked={billingGstEnabled}
                          onChange={(e) => setBillingGstEnabled(e.target.checked)}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                        />
                        <div className="text-left">
                          <span className="font-bold text-slate-800 text-[11px] block">Apply GST ({adminDefaultGstRate}%)</span>
                          <span className="text-[9.5px] font-mono text-gray-400 uppercase tracking-widest block truncate max-w-[150px]">
                            GSTIN: {adminGstNo || 'NOT SET'}
                          </span>
                        </div>
                      </label>
                    </div>

                    {/* Discount Slider/Inputs */}
                    <div className="space-y-1">
                      <span className="text-[9px] uppercase tracking-wider text-gray-400 font-extrabold font-sans block font-semibold">
                        Apply Discount
                      </span>
                      <div className="flex bg-gray-100 p-0.5 rounded-lg mb-2">
                        <button
                          type="button"
                          onClick={() => {
                            setBillingDiscountType('percentage');
                            setBillingDiscountValue(0);
                          }}
                          className={`flex-1 text-[10px] font-bold py-1 rounded-md transition-all cursor-pointer ${
                            billingDiscountType === 'percentage'
                              ? 'bg-white shadow-xs text-blue-600'
                              : 'text-gray-500 hover:text-gray-800'
                          }`}
                        >
                          Percent (%)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBillingDiscountType('flat');
                            setBillingDiscountValue(0);
                          }}
                          className={`flex-1 text-[10px] font-bold py-1 rounded-md transition-all cursor-pointer ${
                            billingDiscountType === 'flat'
                              ? 'bg-white shadow-xs text-blue-600'
                              : 'text-gray-500 hover:text-gray-800'
                          }`}
                        >
                          Flat (₹)
                        </button>
                      </div>

                      <div className="flex gap-2 items-center">
                        <input
                          type="number"
                          value={billingDiscountValue}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value));
                            if (billingDiscountType === 'percentage') {
                              setBillingDiscountValue(Math.min(100, val));
                            } else {
                              setBillingDiscountValue(Math.min(pendingBillAmount, val));
                            }
                          }}
                          placeholder={billingDiscountType === 'percentage' ? 'e.g. 10' : 'e.g. 150'}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 focus:ring-1 focus:ring-blue-500 focus:outline-none font-bold"
                        />
                        <span className="text-gray-400 font-bold font-mono text-sm leading-none">
                          {billingDiscountType === 'percentage' ? '%' : '₹'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Pricing Tally Invoice Breakdown preview */}
                  <div className="border border-slate-100 bg-slate-50/50 p-4 rounded-2xl font-sans text-xs space-y-2">
                    <div className="flex justify-between items-center text-gray-500">
                      <span>Items Subtotal:</span>
                      <span className="font-semibold text-slate-800">₹{pendingBillAmount}</span>
                    </div>

                    {calculatedDiscount > 0 && (
                      <div className="flex justify-between items-center text-red-600 bg-red-50/50 px-2.5 py-1.5 rounded-lg font-semibold">
                        <span>Discount Applied ({billingDiscountType === 'percentage' ? `${billingDiscountValue}%` : 'Flat Match'}):</span>
                        <span className="font-bold">-₹{calculatedDiscount}</span>
                      </div>
                    )}

                    {billingGstEnabled && calculatedGst > 0 && (
                      <div className="flex justify-between items-center text-gray-500">
                        <span>GST ({adminDefaultGstRate}%):</span>
                        <span className="font-semibold text-slate-800">₹{calculatedGst}</span>
                      </div>
                    )}

                    <div className="border-t border-dashed border-gray-200 pt-2.5 flex justify-between items-center text-[13px] font-black text-slate-950">
                      <span>FINAL BILL GRANDE TOTAL:</span>
                      <span className="text-base text-blue-750 font-black">₹{finalGrandTotal}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="px-6 py-4.5 border-t border-gray-100 space-y-4 bg-gray-50/50">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase tracking-wider text-gray-500 font-bold block mb-1">Send Receipt to WhatsApp:</label>
                    <input
                      type="text"
                      placeholder="e.g. 9876543210"
                      value={whatsappTarget}
                      onChange={(e) => setWhatsappTarget(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedTableForBilling(null)}
                      className="flex-1 bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 font-bold py-2.5 rounded-xl transition cursor-pointer text-xs"
                    >
                      Cancel Action
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleCreateAndSaveBill(
                          session.id,
                          table.id,
                          pendingBillAmount,
                          billingGstEnabled,
                          billingDiscountType,
                          billingDiscountValue,
                          adminDefaultGstRate
                        );
                      }}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm text-xs"
                    >
                      <Printer className="w-4 h-4" /> Save & Print Bill
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
