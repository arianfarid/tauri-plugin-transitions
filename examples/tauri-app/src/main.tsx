import { render } from 'solid-js/web'
import 'tauri-plugin-transitions-api'
import './style.css'
import App from './App'

render(() => <App />, document.getElementById('app')!)
