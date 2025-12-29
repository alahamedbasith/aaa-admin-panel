import React, { useState } from 'react';
import './Login.css';

const Login = ({ onLogin = () => { } }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = (e) => {
        e.preventDefault();
        setError('');

        // Demo credentials
        // Credentials from environment variables or default
        const adminUser = import.meta.env.VITE_ADMIN_USER || 'admin';
        const adminPass = import.meta.env.VITE_ADMIN_PASSWORD || '123456';

        if (username === adminUser && password === adminPass) {
            onLogin();
        } else {
            setError('Invalid username or password');
        }
    };

    return (
        <div className="login-page">
            <div className="login-wrapper">
                <div className="login-card">

                    {/* LEFT SIDE */}
                    <div className="login-form">
                        <h1>Admin Panel</h1>
                        <p className="subtitle">AAA Contracting and Maintenance</p>

                        {error && <div className="error-message">{error}</div>}

                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label>Username</label>
                                <input
                                    type="text"
                                    placeholder="admin"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group password-group">
                                <label>Password</label>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                                <button
                                    type="button"
                                    className="toggle-password"
                                    onClick={() => setShowPassword(!showPassword)}
                                >
                                    {showPassword ? 'Hide' : 'Show'}
                                </button>
                            </div>

                            <div className="form-actions">
                                <a
                                    href="#"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        alert('For forgot and change password contact developer: alahamedbasithce@gmail.com');
                                    }}
                                >
                                    Forgot password?
                                </a>
                            </div>

                            <button className="login-btn">Sign In</button>
                        </form>
                    </div>

                    {/* RIGHT SIDE (Desktop only) */}
                    <div className="login-info">
                        <h2>Secure Login</h2>
                        <p>
                            Please enter your details to sign in
                        </p>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default Login;
