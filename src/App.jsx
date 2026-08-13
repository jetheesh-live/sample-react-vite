import { useState } from 'react'
import './App.css'

const BUILD_TIME = __BUILD_TIME__

function App() {
  const [count, setCount] = useState(0)

  return (
    <main className="app">
      <h1>Sample React + Vite For Cpanel check</h1>
      <p className="tagline">
        Deployed to cPanel automatically on every push to <code>main</code>.
      </p>

      <button onClick={() => setCount((c) => c + 1)}>
        count is {count}
      </button>

      <p className="build">Built {BUILD_TIME}</p>
    </main>
  )
}

export default App
