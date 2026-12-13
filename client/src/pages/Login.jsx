import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import './Login.css';
import ThemeToggle from '../components/ThemeToggle';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

const AUTH_BASE_URL = 'http://localhost:5000/auth';

function LoginContent() {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Owner');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const completeAuth = (data) => {
    if (data?.token) {
      localStorage.setItem('token', data.token);
    }
    const resolvedRole = data?.role || data?.user?.role || data?.userData?.role;
    if (resolvedRole) {
      localStorage.setItem('role', resolvedRole);
    }
    setMessage('Login successful! Redirecting...');
    setIsError(false);
    navigate('/dashboard');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setIsError(false);
    setLoading(true);

    try {
      if (isRegister) {
        await axios.post(`${AUTH_BASE_URL}/register`, {
          name,
          email,
          password,
          role,
        });
        setMessage('Account registered successfully! Please Sign In.');
        setIsRegister(false);
        setPassword('');
      } else {
        const response = await axios.post(`${AUTH_BASE_URL}/login`, {
          email,
          password,
        });
        completeAuth(response.data);
      }
    } catch (error) {
      setIsError(true);
      if (error.response) {
        setMessage(error.response.data.error || error.response.data.message || 'Request failed');
      } else {
        setMessage('Network Error. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setMessage('');
    setIsError(false);
    setLoading(true);

    try {
      const response = await axios.post(`${AUTH_BASE_URL}/google`, {
        credential: credentialResponse.credential,
      });
      completeAuth(response.data);
    } catch (error) {
      setIsError(true);
      if (error.response) {
        setMessage(error.response.data.error || error.response.data.message || 'Google login failed');
      } else {
        setMessage('Network Error during Google sign-in.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page} className="login-page">
      <div style={styles.card} className="login-card">
        {/* CHANGE 1: Brand header ke saath ThemeToggle button */}
        <div style={styles.topRow}>
          <div style={styles.brandHeader}>
            <div style={styles.logoMark}>PS</div>
            <div>
              <h2 style={styles.brandTitle}>PumpSync</h2>
              <p style={styles.brandTag}>Station & Fleet Management</p>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <p style={styles.subtitle} className="login-subtitle">
          {isRegister
            ? 'Create an account to manage station & fleet operations'
            : 'Sign in to access your role dashboard'}
        </p>

        <form onSubmit={handleSubmit} style={styles.form}>
          {isRegister && (
            <div style={styles.inputGroup} className="input-group">
              <label style={styles.label}>Full Name</label>
              <input
                type="text"
                placeholder="Enter full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={styles.input}
                required
              />
            </div>
          )}

          <div style={styles.inputGroup} className="input-group">
            <label style={styles.label}>Email Address</label>
            <input
              type="email"
              placeholder="admin@pumpsync.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          <div style={styles.inputGroup} className="input-group">
            <label style={styles.label}>Password</label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={styles.input}
              required
            />
          </div>

          {isRegister && (
            <div style={styles.inputGroup} className="input-group">
              <label style={styles.label}>Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                style={styles.input}
              >
                <option value="Owner">Owner</option>
                <option value="Fleet Manager">Fleet Manager</option>
                <option value="Attendant">Attendant</option>
                <option value="Driver">Driver</option>
                <option value="Inspector">Inspector</option>
              </select>
            </div>
          )}

          <button type="submit" disabled={loading} style={styles.primaryBtn} className="login-button">
            {loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div style={styles.divider}>
          <span style={styles.dividerLine} />
          <span style={styles.dividerLabel}>OR</span>
          <span style={styles.dividerLine} />
        </div>

        <div style={styles.googleBox}>
          {GOOGLE_CLIENT_ID ? (
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => {
                setIsError(true);
                setMessage('Google sign-in was cancelled or failed.');
              }}
              text="continue_with"
              shape="rectangular"
              size="large"
              width="340"
            />
          ) : (
            <p style={styles.hint}>Set VITE_GOOGLE_CLIENT_ID in client/.env</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setIsRegister(!isRegister);
            setMessage('');
            setIsError(false);
          }}
          style={styles.toggleBtn}
        >
          {isRegister
            ? 'Already have an account? Sign In'
            : 'New to PumpSync? Register Account'}
        </button>

        {message && (
          <p
            style={{
              ...styles.message,
              ...(isError ? styles.errorText : styles.successText),
            }}
            className={`message ${isError ? 'error' : 'success'}`}
          >
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

function Login() {
  if (!GOOGLE_CLIENT_ID) {
    return <LoginContent />;
  }

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <LoginContent />
    </GoogleOAuthProvider>
  );
}

/* CHANGE 2: Hard-coded colors ki jagah theme.css variables */
const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    backgroundColor: 'var(--bg-page)',
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    transition: 'background-color 0.2s ease',
  },
  card: {
    width: '100%',
    maxWidth: '404px',
    backgroundColor: 'var(--bg-surface)',
    borderRadius: '16px',
    padding: '28px',
    boxShadow: 'var(--card-shadow)',
    border: '1px solid var(--border-color)',
    transition: 'background-color 0.2s ease, border-color 0.2s ease',
  },
  topRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    marginBottom: '12px',
  },
  brandHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  logoMark: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    backgroundColor: 'var(--accent-primary)',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '0.95rem',
    flexShrink: 0,
  },
  brandTitle: {
    margin: 0,
    fontSize: '1.25rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
  },
  brandTag: {
    margin: 0,
    fontSize: '0.78rem',
    color: 'var(--text-secondary)',
  },
  subtitle: {
    margin: '0 0 18px 0',
    fontSize: '0.88rem',
    color: 'var(--text-secondary)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '13px',
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5px',
  },
  label: {
    fontSize: '0.82rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '10px 12px',
    borderRadius: '9px',
    border: '1px solid var(--border-color)',
    fontSize: '0.9rem',
    color: 'var(--text-primary)',
    backgroundColor: 'var(--bg-subtle)',
  },
  primaryBtn: {
    marginTop: '4px',
    width: '100%',
    padding: '11px 14px',
    borderRadius: '9px',
    border: 'none',
    backgroundColor: 'var(--accent-primary)',
    color: '#ffffff',
    fontSize: '0.92rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  divider: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    margin: '18px 0 14px 0',
  },
  dividerLine: {
    flex: 1,
    height: '1px',
    backgroundColor: 'var(--border-color)',
  },
  dividerLabel: {
    fontSize: '0.72rem',
    fontWeight: 600,
    color: 'var(--text-muted)',
  },
  googleBox: {
    display: 'flex',
    justifyContent: 'center',
  },
  hint: {
    margin: 0,
    fontSize: '0.78rem',
    color: 'var(--text-secondary)',
  },
  toggleBtn: {
    width: '100%',
    background: 'none',
    border: 'none',
    color: 'var(--accent-blue)',
    marginTop: '14px',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '0.84rem',
  },
  message: {
    marginTop: '12px',
    marginBottom: 0,
    padding: '9px 11px',
    borderRadius: '8px',
    fontSize: '0.82rem',
    textAlign: 'center',
  },
  errorText: {
    backgroundColor: 'var(--danger-bg)',
    color: 'var(--danger-text)',
    border: '1px solid var(--danger-text)',
  },
  successText: {
    backgroundColor: 'var(--success-bg)',
    color: 'var(--success-text)',
    border: '1px solid var(--success-text)',
  },
};

export default Login;
