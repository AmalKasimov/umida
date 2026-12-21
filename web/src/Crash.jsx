import { Component } from 'react'
import { T } from './i18n.js'

// Ошибка в интерфейсе не должна оставлять белый экран: показываем 102 и кнопку перезагрузки
export default class Crash extends Component {
  state = { err: null }
  static getDerivedStateFromError(err) { return { err } }
  render() {
    if (!this.state.err) return this.props.children
    const t = T[document.documentElement.lang === 'uz' ? 'uz' : 'ru']
    return (
      <div className="loading"><div className="center" role="alert">
        <p>{t.crash}</p>
        <div className="row" style={{ justifyContent: 'center' }}><a className="btn danger" href="tel:102">102</a><button className="btn primary" onClick={() => location.reload()}>{t.reload}</button></div>
      </div></div>
    )
  }
}
