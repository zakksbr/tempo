// Dernier recours : un écran qui plante laisse un message et de quoi repartir, pas une page blanche.
import { Component } from 'react';

export default class Secours extends Component {
  state = { panne: false };

  static getDerivedStateFromError() {
    return { panne: true };
  }

  render() {
    if (!this.state.panne) return this.props.children;
    return (
      <div className="porte">
        <p className="erreur">Cette page ne s'affiche pas.</p>
        <button type="button" className="action" onClick={() => { window.location.hash = '/'; window.location.reload(); }}>Recharger Tempo</button>
      </div>
    );
  }
}
