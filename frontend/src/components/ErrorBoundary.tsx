import { Component, type ReactNode } from 'react';
import { Button } from './ui/Button';
import { StatusScreen } from './ui/StatusScreen';

interface State { hasError: boolean }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <StatusScreen
          title="Algo salió mal"
          action={<Button fullWidth onClick={() => window.location.reload()}>Recargar</Button>}
        >
          Recarga para seguir. Si estabas cobrando, revisa en Pedidos si el pedido se guardó.
        </StatusScreen>
      );
    }
    return this.props.children;
  }
}
