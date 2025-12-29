import { useState } from 'react'
import './App.css'
import Login from './components/Login'
import Dashboard from './components/Dashboard'
import Statements from './components/Statements'
import StatementDetail from './components/StatementDetail'

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [currentView, setCurrentView] = useState('dashboard')

  const handleLogin = () => {
    setIsAuthenticated(true);
    setCurrentView('dashboard');
  }

  const handleNavigate = (view) => {
    setCurrentView(view);
  }

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />
  }

  if (currentView === 'statements') {
    return <Statements
      onBack={() => setCurrentView('dashboard')}
      onNavigate={(category) => setCurrentView(`statements-${category}`)}
    />
  }

  if (currentView.startsWith('statements-')) {
    const category = currentView.split('-')[1]; // e.g., 'Mechanical' from 'statements-Mechanical'
    return <StatementDetail
      category={category}
      onBack={() => setCurrentView('statements')}
    />
  }

  return <Dashboard onNavigate={handleNavigate} />
}
export default App
