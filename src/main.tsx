import '@fontsource-variable/archivo'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Journey } from './journey/Journey'
import { Sources } from './Sources'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Journey />
    <Sources />
  </StrictMode>,
)
