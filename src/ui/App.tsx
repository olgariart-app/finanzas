// Pantalla provisional de la fase 0: comprueba que la app se compila, se instala y se publica.
export function App() {
  return (
    <main style={{ padding: 32, fontFamily: 'system-ui', color: '#252523', background: '#F7F6F3', minHeight: '100vh' }}>
      <h1 style={{ fontWeight: 400 }}>Finanzas</h1>
      <p>Base técnica v{__APP_VERSION__}. Las pantallas llegan en la fase 3.</p>
    </main>
  );
}
