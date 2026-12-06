import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import './Dashboard.css';
import { QRCodeSVG } from 'qrcode.react';

const ROLE_MENUS = {
  owner: [
    { label: 'Overview', path: null, active: true },
    { label: 'Manage Pumps', path: '/manage-pumps' },
    { label: 'Fuel Inventory', path: '/fuel-inventory' },
    { label: 'Daily Reports', path: '/daily-reports' },
    { label: 'Fleet & QR', path: '/fleet' },
    { label: 'QR Fuel Entry', path: '/fuel-entry' },
    { label: 'Reconciliation & Alerts', path: '/reconciliation' },
    { label: 'Settings', path: '/settings' },
  ],
  fleet_manager: [
    { label: 'Overview', path: null, active: true },
    { label: 'Drivers & Vehicles', path: '/fleet' },
    { label: 'Fuel Limits & Time Windows', path: '/fleet-limits' },
    { label: 'Company Transactions', path: '/daily-reports' },
    { label: 'Settings', path: '/settings' },
  ],
  attendant: [
    { label: 'My Information', path: null, active: true },
  ],
  driver: [
    { label: 'My Balance & QR', path: null, active: true },
  ],
  inspector: [
    { label: 'Read-Only Audit Overview', path: null, active: true },
  ],
};

function normalizeRole(rawRole) {
  if (!rawRole) return 'owner';
  const cleaned = rawRole.toString().trim().toLowerCase().replace(/\s+/g, '_');
  if (cleaned === 'manager') return 'fleet_manager';
  return ROLE_MENUS[cleaned] ? cleaned : 'owner';
}

function Dashboard() {
  const [userData, setUserData] = useState(null);
  const [driverData, setDriverData] = useState(null);
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalPumps: 0,
    petrolStock: 0,
    dieselStock: 0,
    todaySales: 0,
  });
  const [myEntries, setMyEntries] = useState([]);

  const activeRole = normalizeRole(userData?.role || localStorage.getItem('role'));
  const menuItems = ROLE_MENUS[activeRole] || ROLE_MENUS.owner;
  const [activeMenu, setActiveMenu] = useState('Overview');

  useEffect(() => {
    const fetchDashboardStats = async () => {
      const token = localStorage.getItem('token');
      const authHeaders = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

      try {
        const [pumpsRes, invRes, salesRes] = await Promise.all([
          axios.get('http://localhost:5000/api/pumps/all', authHeaders),
          axios.get('http://localhost:5000/api/inventory/all', authHeaders),
          axios.get('http://localhost:5000/api/sales/all', authHeaders),
        ]);

        const pumps = Array.isArray(pumpsRes.data) ? pumpsRes.data : pumpsRes.data?.data || [];
        const tanks = Array.isArray(invRes.data) ? invRes.data : invRes.data?.data || [];
        const sales = Array.isArray(salesRes.data) ? salesRes.data : salesRes.data?.data || [];

        const petrolTank = tanks.find((t) => t.fuelType === 'Petrol' || t.fuel_type === 'Petrol');
        const dieselTank = tanks.find((t) => t.fuelType === 'Diesel' || t.fuel_type === 'Diesel');

        const today = new Date().toDateString();
        const todayRevenue = sales
          .filter((s) => {
            const rawDate = s.saleDate || s.sale_date;
            return rawDate && new Date(rawDate).toDateString() === today;
          })
          .reduce((sum, s) => sum + Number(s.totalAmount ?? s.total_amount ?? s.amount ?? 0), 0);

        setStats({
          totalPumps: pumps.length,
          petrolStock: petrolTank ? Number(petrolTank.currentStock ?? petrolTank.current_stock ?? 0) : 0,
          dieselStock: dieselTank ? Number(dieselTank.currentStock ?? dieselTank.current_stock ?? 0) : 0,
          todaySales: todayRevenue,
        });
        setMyEntries(sales);
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
      }
    };

    fetchDashboardStats();
  }, []);

  useEffect(() => {
    const fetchUserProfile = async () => {
      const token = localStorage.getItem('token');
      const savedRole = localStorage.getItem('role');

      if (!token) {
        navigate('/');
        return;
      }

      if (savedRole) {
        setUserData((prev) => prev || { role: savedRole });
      }

      try {
        const response = await axios.get('http://localhost:5000/auth/profile', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const profile =
          response.data?.userData ||
          response.data?.user ||
          response.data?.data ||
          response.data;

        if (profile && typeof profile === 'object') {
          setUserData(profile);
          if (profile.role) {
            localStorage.setItem('role', profile.role);
          }
        }
      } catch (error) {
        console.error('Profile fetch error:', error.response?.data || error.message);
        if (!savedRole) {
          localStorage.removeItem('token');
          localStorage.removeItem('role');
          navigate('/');
        }
      }
    };

    fetchUserProfile();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setDriverData(null);
    navigate('/');
  };

  const isSingleMenuRole =
    activeRole === 'driver' || activeRole === 'attendant' || activeRole === 'inspector';

  const pageTitle =
    activeRole === 'driver'
      ? 'My Balance & QR Pass'
      : activeRole === 'attendant'
      ? 'My Information & Shift Entries'
      : activeRole === 'inspector'
      ? 'Read-Only Audit Overview'
      : 'System Overview';

  return (
    <div className="dashboard-container">
      {/* Left Sidebar */}
      <div className="sidebar">
        <div className="sidebar-brand">PumpSync</div>
        <ul className="sidebar-menu">
          {menuItems.map((item) => (
            <li
              key={item.label}
              className={
                isSingleMenuRole || activeMenu === item.label ? 'active' : ''
              }
              onClick={() => {
                setActiveMenu(item.label);
                if (item.path) navigate(item.path);
              }}
            >
              {item.label}
            </li>
          ))}
        </ul>
      </div>

      {/* Right Main Content */}
      <div className="main-content">
        {/* Top Navigation Bar */}
        <div className="topbar">
          <div className="topbar-welcome">
            {userData ? (
              <span>
                Welcome back, <span className="role-badge">{userData.role || activeRole}</span>!
              </span>
            ) : (
              <span>Loading profile...</span>
            )}
          </div>
          <button className="logout-button" onClick={handleLogout}>
            Logout
          </button>
        </div>

        {/* Page Content */}
        <div className="dashboard-content">
          <h2 className="dashboard-title">{pageTitle}</h2>

          {activeRole === 'owner' && (
            <div className="cards-grid">
              <div className="stat-card">
                <h3>Total Pumps</h3>
                <p className="value">{stats.totalPumps}</p>
              </div>
              <div className="stat-card" style={{ borderTopColor: '#2ecc71' }}>
                <h3>Available Petrol</h3>
                <p className="value">{stats.petrolStock.toLocaleString()} L</p>
              </div>
              <div className="stat-card" style={{ borderTopColor: '#f1c40f' }}>
                <h3>Available Diesel</h3>
                <p className="value">{stats.dieselStock.toLocaleString()} L</p>
              </div>
              <div className="stat-card" style={{ borderTopColor: '#9b59b6' }}>
                <h3>Today's Sales</h3>
                <p className="value">Rs {stats.todaySales.toLocaleString()}</p>
              </div>
            </div>
          )}

          {activeRole === 'fleet_manager' && (
            <div className="cards-grid">
              <div className="stat-card">
                <h3>Fleet Management</h3>
                <p className="value">Drivers & Vehicles</p>
              </div>
              <div className="stat-card" style={{ borderTopColor: '#2ecc71' }}>
                <h3>Fuel Limits</h3>
                <p className="value">Monthly & Time Windows</p>
              </div>
              <div className="stat-card" style={{ borderTopColor: '#f1c40f' }}>
                <h3>Company Transactions</h3>
                <p className="value">Rs {stats.todaySales.toLocaleString()}</p>
              </div>
            </div>
          )}

          {activeRole === 'attendant' && (
            <>
              <div className="cards-grid">
                <div className="stat-card">
                  <h3>My Logged Entries</h3>
                  <p className="value">{myEntries.length}</p>
                </div>
                <div className="stat-card" style={{ borderTopColor: '#2ecc71' }}>
                  <h3>My Shift Volume</h3>
                  <p className="value">
                    {myEntries.reduce(
                      (sum, item) => sum + Number(item.litersSold ?? item.liters_sold ?? item.liters ?? item.quantity ?? 0),
                      0
                    )}{' '}
                    L
                  </p>
                </div>
                <div className="stat-card" style={{ borderTopColor: '#f1c40f' }}>
                  <h3>My Shift Sales</h3>
                  <p className="value">
                    Rs{' '}
                    {myEntries
                      .reduce(
                        (sum, item) => sum + Number(item.totalAmount ?? item.total_amount ?? item.amount ?? 0),
                        0
                      )
                      .toLocaleString()}
                  </p>
                </div>
              </div>

              <div style={{ background: '#fff', padding: '18px', borderRadius: '10px', marginTop: '20px' }}>
                <h3 style={{ marginTop: 0, marginBottom: '10px' }}>My Information</h3>
                <p style={{ margin: '4px 0', color: '#334155' }}>
                  <strong>Name:</strong> {userData?.name || userData?.fullName || 'Attendant'}
                </p>
                <p style={{ margin: '4px 0', color: '#334155' }}>
                  <strong>Email:</strong> {userData?.email || 'N/A'}
                </p>
                <p style={{ margin: '4px 0', color: '#334155' }}>
                  <strong>Role:</strong> {userData?.role || 'Attendant'}
                </p>
              </div>

              <div style={{ background: '#fff', padding: '18px', borderRadius: '10px', marginTop: '20px' }}>
                <h3 style={{ marginTop: 0, marginBottom: '12px' }}>My Recent Fuel / Shift Entries</h3>
                {myEntries.length === 0 ? (
                  <p style={{ color: '#64748b', margin: 0 }}>No entries recorded under your account yet.</p>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
                        <th style={{ padding: '8px' }}>Date / Time</th>
                        <th style={{ padding: '8px' }}>Fuel / Pump</th>
                        <th style={{ padding: '8px' }}>Liters</th>
                        <th style={{ padding: '8px' }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myEntries.map((entry, idx) => {
                        const rawDate = entry.saleDate || entry.sale_date;
                        const fuelLabel = entry.fuelType || entry.fuel_type || entry.pumpNumber || entry.pump_number || 'Fuel Entry';
                        const litersVal = entry.litersSold ?? entry.liters_sold ?? entry.liters ?? entry.quantity ?? 0;
                        const amountVal = entry.totalAmount ?? entry.total_amount ?? entry.amount ?? 0;

                        return (
                          <tr key={entry.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '8px' }}>
                              {rawDate ? new Date(rawDate).toLocaleString() : 'Today'}
                            </td>
                            <td style={{ padding: '8px' }}>{fuelLabel}</td>
                            <td style={{ padding: '8px' }}>{litersVal} L</td>
                            <td style={{ padding: '8px' }}>Rs {Number(amountVal).toLocaleString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

          {activeRole === 'driver' && (
            <>
              <div className="cards-grid">
                <div className="stat-card">
                  <h3>My Fuel Balance</h3>
                  <p className="value">
                    {driverData?.remainingBalance ?? driverData?.fuelBalance ?? '0 L / PKR 0'}
                  </p>
                </div>
                <div className="stat-card" style={{ borderTopColor: '#2ecc71' }}>
                  <h3>Assigned Vehicle & Limit</h3>
                  <p className="value">
                    {driverData?.vehicleNumber || 'Assigned Pass'}
                  </p>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '18px',
                  marginTop: '20px',
                }}
              >
                <div style={{ background: '#fff', padding: '18px', borderRadius: '10px' }}>
                  <h3 style={{ marginBottom: '10px' }}>My QR Fuel Pass</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <QRCodeSVG
                      value={JSON.stringify({
                        driverId: userData?.id || userData?.email || 'driver',
                        name: userData?.name || 'Driver',
                        role: 'driver',
                        vehicle: driverData?.vehicleNumber || null,
                      })}
                      size={120}
                    />
                    <div>
                      <p style={{ color: '#475569', margin: '0 0 6px 0' }}>
                        <strong>Pass ID:</strong> {driverData?.qrCode || `DRV-${userData?.id || 'PASS'}`}
                      </p>
                      <p style={{ color: '#64748b', margin: 0, fontSize: '0.9rem' }}>
                        Show this QR at the pump for fuel dispensing.
                      </p>
                    </div>
                  </div>
                </div>

                <div style={{ background: '#fff', padding: '18px', borderRadius: '10px' }}>
                  <h3 style={{ marginBottom: '10px' }}>My Information</h3>
                  <p style={{ color: '#475569', margin: '4px 0' }}>
                    <strong>Name:</strong> {userData?.name || userData?.fullName || 'Driver'}
                  </p>
                  <p style={{ color: '#475569', margin: '4px 0' }}>
                    <strong>Email:</strong> {userData?.email || 'N/A'}
                  </p>
                  <p style={{ color: '#475569', margin: '4px 0' }}>
                    <strong>Role:</strong> {userData?.role || 'Driver'}
                  </p>
                </div>
              </div>
            </>
          )}

          {activeRole === 'inspector' && (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: '#fff',
                  padding: '14px 18px',
                  borderRadius: '10px',
                  marginBottom: '18px',
                  borderLeft: '4px solid #e74c3c',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div>
                  <strong>Inspector Read-Only Mode</strong>
                  <p style={{ margin: '2px 0 0 0', color: '#64748b', fontSize: '0.9rem' }}>
                    View aggregated pump totals, stock, and sales records in read-only mode. Editing is disabled.
                  </p>
                </div>
                <span
                  style={{
                    background: '#fee2e2',
                    color: '#b91c1c',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    fontSize: '0.8rem',
                    fontWeight: '600',
                  }}
                >
                  READ ONLY
                </span>
              </div>

              <div className="cards-grid">
                <div className="stat-card">
                  <h3>Monitored Pumps</h3>
                  <p className="value">{stats.totalPumps}</p>
                </div>
                <div className="stat-card" style={{ borderTopColor: '#2ecc71' }}>
                  <h3>Available Petrol</h3>
                  <p className="value">{stats.petrolStock.toLocaleString()} L</p>
                </div>
                <div className="stat-card" style={{ borderTopColor: '#f1c40f' }}>
                  <h3>Available Diesel</h3>
                  <p className="value">{stats.dieselStock.toLocaleString()} L</p>
                </div>
                <div className="stat-card" style={{ borderTopColor: '#e74c3c' }}>
                  <h3>Today's Sales</h3>
                  <p className="value">Rs {stats.todaySales.toLocaleString()}</p>
                </div>
              </div>

              <div style={{ background: '#fff', padding: '18px', borderRadius: '10px', marginTop: '20px' }}>
                <h3 style={{ marginTop: 0, marginBottom: '10px' }}>Inspector Profile</h3>
                <p style={{ margin: '4px 0', color: '#334155' }}>
                  <strong>Name:</strong> {userData?.name || userData?.fullName || 'Inspector'}
                </p>
                <p style={{ margin: '4px 0', color: '#334155' }}>
                  <strong>Email:</strong> {userData?.email || 'N/A'}
                </p>
                <p style={{ margin: '4px 0', color: '#334155' }}>
                  <strong>Role:</strong> {userData?.role || 'Inspector'}
                </p>
              </div>

              <div style={{ background: '#fff', padding: '18px', borderRadius: '10px', marginTop: '20px' }}>
                <h3 style={{ marginTop: 0, marginBottom: '12px' }}>Recorded Sales (Read-Only Audit)</h3>
                {myEntries.length === 0 ? (
                  <p style={{ color: '#64748b', margin: 0 }}>No sales records available to inspect.</p>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
                        <th style={{ padding: '8px' }}>Pump</th>
                        <th style={{ padding: '8px' }}>Fuel</th>
                        <th style={{ padding: '8px' }}>Liters</th>
                        <th style={{ padding: '8px' }}>Amount</th>
                        <th style={{ padding: '8px' }}>Recorded By Role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myEntries.map((entry, idx) => (
                        <tr key={entry.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '8px' }}>{entry.pumpNumber || entry.pump_number || 'N/A'}</td>
                          <td style={{ padding: '8px' }}>{entry.fuelType || entry.fuel_type || 'N/A'}</td>
                          <td style={{ padding: '8px' }}>{entry.litersSold ?? entry.liters_sold ?? 0} L</td>
                          <td style={{ padding: '8px' }}>
                            Rs {Number(entry.totalAmount ?? entry.total_amount ?? 0).toLocaleString()}
                          </td>
                          <td style={{ padding: '8px' }}>{entry.createdByRole || entry.created_by_role || 'System'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;