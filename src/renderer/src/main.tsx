import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/literata/400.css'
import '@fontsource/literata/400-italic.css'
import '@fontsource/literata/500.css'
import '@fontsource/literata/600.css'
import '@fontsource/marck-script/400.css'
import './styles.css'
import './print.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { PrintView } from './screens/PrintView'

// Dropping a file outside the editor must not open it in place of the app.
for (const type of ['dragover', 'drop']) window.addEventListener(type, (e) => e.preventDefault())

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>{location.hash === '#print' ? <PrintView /> : <App />}</StrictMode>,
  )
}
