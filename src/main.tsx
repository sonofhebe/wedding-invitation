import { createRoot } from 'react-dom/client'
import '@fontsource/elsie/400.css'
import '@fontsource/elsie-swash-caps/400.css'
import '@fontsource/amiri-quran/400.css'
import '@fontsource-variable/albert-sans/index.css'
import './style.css'
import { App } from './App.tsx'

createRoot(document.getElementById('root')!).render(<App />)
