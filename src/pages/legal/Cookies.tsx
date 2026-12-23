import LegalLayout from './LegalLayout';

export default function Cookies() {
  return (
    <LegalLayout title="Política de cookies" lastUpdated="2026-12-23">
      <p>Esta política describe el uso de cookies y tecnologías similares en <strong>WindFlowRadar</strong>, conforme al artículo 22 de la <strong>LSSI-CE</strong>, las directrices de la <strong>AEPD</strong>, la directiva ePrivacy de la UE y el <strong>UK PECR</strong>.</p>

      <h2>1. Qué guardamos en tu dispositivo</h2>
      <p>Solo lo imprescindible para que la aplicación funcione, en el almacenamiento local del navegador:</p>
      <ul>
        <li><code>sb-*</code> (Supabase): tu sesión, si entras con tu cuenta.</li>
        <li><code>windradar_*</code> y <code>windradar-*</code>: preferencias (tema, idioma, ajustes), favoritos y búsquedas recientes.</li>
        <li>Copia de la aplicación y de las últimas previsiones, para que abra más rápido y sin conexión.</li>
      </ul>
      <p>Al ser necesarias para prestar el servicio que pides, no requieren consentimiento (art. 22.2 LSSI). <strong>No usamos cookies de analítica ni de publicidad.</strong></p>

      <h2>2. Cómo borrarlas</h2>
      <p>Puedes eliminar estos datos desde tu navegador:</p>
      <ul>
        <li><a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer">Chrome</a></li>
        <li><a href="https://support.mozilla.org/es/kb/habilitar-y-deshabilitar-cookies-sitios-web-rastrear-preferencias" target="_blank" rel="noopener noreferrer">Firefox</a></li>
        <li><a href="https://support.apple.com/es-es/guide/safari/sfri11471/mac" target="_blank" rel="noopener noreferrer">Safari</a></li>
        <li><a href="https://support.microsoft.com/es-es/microsoft-edge" target="_blank" rel="noopener noreferrer">Edge</a></li>
      </ul>
    </LegalLayout>
  );
}
