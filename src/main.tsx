import '@fontsource-variable/archivo'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { useStill } from './device'
import './index.css'
import { Journey } from './journey/Journey'
import { Pictures } from './journey/Pictures'
import { Play } from './play/Play'
import { Sources } from './Sources'

function Page() {
  const still = useStill()
  return (
    <>
      <main>
        {still ? <Pictures /> : <Journey />}
        <Play />
      </main>
      <Sources />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)
