import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// No StrictMode: its dev double-mount makes drei <Html> labels log unmount errors.
createRoot(document.getElementById('root')!).render(<App />)
