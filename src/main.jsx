import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { JwtAuthProvider } from './context/JwtAuthContext.jsx'
import { SrsProvider } from './context/SrsContext.jsx'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <JwtAuthProvider>
        <SrsProvider>
          <App />
        </SrsProvider>
      </JwtAuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
