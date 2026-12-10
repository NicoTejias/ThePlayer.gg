export function getPageTitleForPath(pathname: string): string {
  const path = pathname.toLowerCase();

  if (path === '/' || path === '/home') return 'Inicio';
  if (path === '/planner' || path.startsWith('/planner/')) return 'Player Planner';
  if (path === '/ranking') return 'Ranking';
  if (path === '/eventos') return 'Eventos';
  if (path === '/tiendas') return 'Tiendas';
  if (path === '/torneos' || path === '/torneos/inscribir' || path.startsWith('/torneos/')) {
    return 'Torneos';
  }
  if (path === '/calendario') return 'Calendario';
  if (path === '/foro' || path.startsWith('/foro/')) return 'Foro';
  if (
    path === '/media' ||
    path.startsWith('/media/') ||
    path === '/contenido' ||
    path === '/content'
  ) {
    return 'Contenido';
  }
  if (path === '/commander') return 'Commander';
  if (path === '/pauper') return 'Pauper';
  if (path === '/premodern') return 'Premodern';
  if (path === '/ligas' || path.startsWith('/leagues/')) return 'Ligas';
  if (path === '/hall-of-fame') return 'Salón de la Fama';
  if (path === '/envivo') return 'En Vivo';
  if (path === '/pls') return 'PLS';
  if (path.startsWith('/equipo/')) return 'Equipo';
  if (path === '/stats') return 'Estadísticas';
  if (path === '/dashboard/tienda') return 'Panel de Tienda';
  if (path === '/dashboard/jugador') return 'Mi Panel';
  if (path === '/dashboard/creador') return 'Panel Creador';
  if (path === '/admin' || path.startsWith('/admin/')) return 'Panel Admin';
  if (path === '/login' || path === '/auth') return 'Iniciar Sesión';
  if (path === '/forgot-password' || path === '/reset-password') return 'Recuperar Contraseña';
  if (path === '/confirm-email') return 'Confirmar Correo';
  if (path === '/settings') return 'Configuración';
  if (path === '/notifications') return 'Notificaciones';
  if (path === '/favorites') return 'Favoritos';
  if (path === '/soporte') return 'Soporte';
  if (path === '/quienes-somos') return 'Quiénes Somos';
  if (path === '/reglamento') return 'Reglamento';
  if (path === '/terminos') return 'Términos y Condiciones';
  if (path === '/premium') return 'Suscripciones';
  if (path === '/creadores') return 'Creadores';
  if (path === '/universe' || path === '/universe-selection') return 'Elegir Universo';
  if (path.startsWith('/seller/')) return 'Perfil de Vendedor';

  return 'Página no encontrada';
}
