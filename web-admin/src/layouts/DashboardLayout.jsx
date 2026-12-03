import { displayLabel } from "../utils/displayLabels";
import { useContext, useState, useCallback } from 'react';
import { useUnreadNotifications } from '../hooks/useNotifications';

import {
    Link,
    NavLink,
    Outlet,
    useLocation,
    useNavigate,
} from 'react-router-dom';

import {
    BookOpen,
    ClipboardList,
    Megaphone,
    LogOut,
    UserRound,
    ArrowLeft,
    LayoutDashboard,
    Menu,
    X,
    ChevronRight,
    ChevronDown,
    GraduationCap,
    ShieldCheck,
    PanelLeftClose,
    PanelLeftOpen,
    Settings2,
    ContactRound,
    UsersRound,
    Presentation,
    Building2,
    MailCheck,
    School,
    Layers3,
    UserCog,
    MessageSquareText,
} from 'lucide-react';

import { AuthContext } from '../context/AuthContext';
import WebPushSettings from '../components/WebPushSettings';
import InstallPwaButton from '../components/InstallPwaButton';
import { revokePushOnLogout } from '../services/webPush';
import BackgroundLayout from './BackgroundLayout';
import logo from '../assets/images/logo2.png';
import { hasAny } from '../config/permissions';

function getRoles(user) {
    if (!Array.isArray(user?.roles)) return [];

    return user.roles
        .map((role) => {
            if (typeof role === 'string') {
                return role.toUpperCase();
            }

            return String(
                role?.name || role?.role || ''
            ).toUpperCase();
        })
        .filter(Boolean);
}

const ROLE_LABELS = {
    SUPER_ADMIN: 'Superadministrador',
    DIRECTOR: 'Directivo',
    PRECEPTOR: 'Preceptor',
    TEACHER: 'Docente',
    STUDENT: 'Alumno',
};

// Sidebar institucional: cinco grupos, cuatro separadores, sin submenús.
// Las pantallas internas de gestión siguen accesibles DESDE el Panel principal.
const NAVIGATION_GROUPS = [
    { label: 'Inicio', items: [
        { to: '/dashboard', label: 'Panel principal', Icon: LayoutDashboard, end: true },
    ] },
    { label: 'Avisos', items: [
        { to: '/dashboard/early-notices', label: 'Avisos tempranos', Icon: ClipboardList },
        { to: '/dashboard/institution-communications', label: 'Avisos institucionales', Icon: Megaphone },
    ] },
    { label: 'Administración', items: [
        { to: '/dashboard?section=academic', label: 'Gestión académica', Icon: GraduationCap,
          administratorOnly: true, actionAny: ['institution:manage', 'career:manage', 'course:manage', 'subject:manage'] , section: 'academic'},
        { to: '/dashboard?section=users', label: 'Gestión de usuarios', Icon: UsersRound,
          administratorOnly: true, actionAny: ['teacher:manage', 'student:view', 'preceptor:manage', 'selfSignup:approve', 'invitation:manage'], section: 'users' },
    ] },
    { label: 'Cuenta', items: [
        { to: '/dashboard/profile', label: 'Perfil', Icon: UserRound },
    ] },
    { label: 'Comunidad', items: [
    { to: '/dashboard/forum', label: 'Foro', Icon: MessageSquareText },
    { to: '/dashboard/directory', label: 'Directorio de contactos', Icon: ContactRound },
] },
];

function getInitials(user) {
    const first = user?.firstName?.trim()?.charAt(0) || '';
    const last = user?.lastName?.trim()?.charAt(0) || '';

    return `${first}${last}`.toUpperCase() || 'U';
}

function SidebarLink({
    to,
    label,
    Icon,
    end = false,
    collapsed = false,
    onNavigate,
    unreadCount = 0,
    section,
}) {
    const routeLocation = useLocation();
    const dashboardRoot = /^\/dashboard\/?$/.test(routeLocation.pathname);
    const selectedSection = new URLSearchParams(routeLocation.search).get('section') || routeLocation.state?.section;
    const nestedSection = /^\/dashboard\/(students|teachers|preceptors|directors|invitations|staff)(\/|$)/.test(routeLocation.pathname)
        ? 'users'
        : /^\/dashboard\/(careers|courses|subjects|institution|assignments|subject-schedules)(\/|$)/.test(routeLocation.pathname)
            ? 'academic'
            : null;
    const pageActive = section
        ? (dashboardRoot && selectedSection === section) || nestedSection === section
        : to === '/dashboard'
            ? dashboardRoot && !selectedSection
            : routeLocation.pathname === to || routeLocation.pathname.startsWith(`${to}/`);
    return (
        <NavLink
            to={to}
            end={end}
            onClick={onNavigate}
            title={collapsed ? label : undefined}
            className={() =>
                `eq-side-link ${pageActive ? "eq-side-active" : ""} group relative flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm font-medium transition-all duration-200 ${pageActive
                    ? 'border-blue-500/25 bg-blue-500/15 text-blue-300 shadow-sm shadow-blue-950/10'
                    : 'border-transparent text-slate-400 hover:border-slate-700/70 hover:bg-slate-800/70 hover:text-white'
                } ${collapsed ? 'justify-center' : ''}`
            }
        >
            {() => (
                <>
                    {pageActive && (
                        <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-blue-400" />
                    )}

                    <Icon
                        size={19}
                        strokeWidth={pageActive ? 2.3 : 1.9}
                        className={`shrink-0 ${pageActive
                                ? 'text-blue-400'
                                : 'text-slate-400 group-hover:text-blue-300'
                            }`}
                    />

                    {collapsed && unreadCount > 0 && (
                        <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                    )}

                    {!collapsed && (
                        <>
                            <span className="min-w-0 flex-1 truncate">
                                {label}
                            </span>

                            {unreadCount > 0 && (
                                <span aria-label={`${unreadCount} notificaciones sin leer`} className="inline-flex min-w-6 items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-xs font-bold text-white">
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                            )}

                            {pageActive && (
                                <ChevronRight
                                    size={15}
                                    className="text-blue-400"
                                />
                            )}
                        </>
                    )}
                </>
            )}
        </NavLink>
    );
}

function UserAvatar({ user, size = 'normal' }) {
    return (
        <div
            className={`flex shrink-0 items-center justify-center rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-600/30 to-cyan-500/10 font-bold text-blue-200 ${size === 'large'
                    ? 'h-12 w-12 text-base'
                    : 'h-10 w-10 text-sm'
                }`}
        >
            {getInitials(user)}
        </div>
    );
}

export default function DashboardLayout() {
    const { user, token, logoutContext } = useContext(AuthContext);
    const location = useLocation();
    const navigate = useNavigate();
    const unreadCount = useUnreadNotifications(Boolean(user));

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [profileMenuOpen, setProfileMenuOpen] = useState(false);
    const [dashboardHeader, setDashboardHeader] = useState(null);
    const updateDashboardHeader = useCallback(value => setDashboardHeader(value), []);

    const isRoot =
        location.pathname === '/dashboard' ||
        location.pathname === '/dashboard/';

    const roles = getRoles(user);

    const isTeacher =
        roles.includes('TEACHER') ||
        Boolean(user?.teacherProfile);
    const isAdministrator = roles.some(role => ['SUPER_ADMIN', 'DIRECTOR', 'PRECEPTOR'].includes(role)) || user?.isSuperAdmin === true;

    const displayRoles = [...roles];

    if (
        user?.isSuperAdmin &&
        !displayRoles.includes('SUPER_ADMIN')
    ) {
        displayRoles.unshift('SUPER_ADMIN');
    }
    const canViewConfiguration = displayRoles.some(role => ['SUPER_ADMIN', 'DIRECTOR', 'PRECEPTOR'].includes(role));

    const fullName =
        [user?.firstName, user?.lastName]
            .filter(Boolean)
            .join(' ') || 'Usuario';

    const visibleGroups = NAVIGATION_GROUPS.map(group => ({
        ...group,
        items: group.items.filter(item =>
            (!item.administratorOnly || isAdministrator) &&
            (!item.actionAny || item.actionAny.some(action => hasAny(displayRoles, action)))
        ),
    })).filter(group => group.items.length > 0);
    const visibleNavigation = visibleGroups.flatMap(group => group.items);

    const currentPage =
        [...visibleNavigation]
            .sort((a, b) => b.to.length - a.to.length)
            .find((item) =>
                item.end
                    ? isRoot
                    : location.pathname === item.to ||
                    location.pathname.startsWith(`${item.to}/`)
            )?.label ||
        (isRoot ? 'Panel principal' : location.pathname === '/dashboard/service-config' ? 'Configuración' : 'Gestión académica');

    const todayLabel = new Intl.DateTimeFormat('es-AR', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    }).format(new Date());
    const routeNames = {
        directors: 'Directivos', preceptors: 'Preceptores', teachers: 'Docentes',
        students: 'Alumnos', invitations: 'Invitaciones', careers: 'Carreras',
        courses: 'Cursos', subjects: 'Materias', institution: 'Institución',
        'subject-schedules': 'Horarios de materias', 'my-subjects': 'Mis cursos',
        'early-notices': 'Avisos tempranos',
        'institution-communications': 'Comunicaciones institucionales',
        staff: 'Solicitudes de personal', directory: 'Directorio institucional',
        profile: 'Mi perfil',
        'service-config': 'Configuración',
        forum: 'Foro',
    };
    const routePart = location.pathname.split('/')[2];
    const assignmentRouteTitles = {
        students: 'Matrículas de alumnos', teachers: 'Asignación de docentes', schedules: 'Horarios y turnos',
    };
    const headerTitle = isRoot
        ? (dashboardHeader?.title || `¡Hola, ${user?.firstName || 'Usuario'}!`)
        : (routePart === 'assignments'
            ? (assignmentRouteTitles[location.pathname.split('/')[3]] || 'Asignaciones')
            : routeNames[routePart] || currentPage);
    const headerEyebrow = isRoot
        ? (dashboardHeader?.eyebrow || todayLabel)
        : (['students', 'teachers', 'preceptors', 'directors', 'invitations'].includes(routePart)
            ? 'Gestión de usuarios'
            : ['careers', 'courses', 'subjects', 'subject-schedules', 'institution', 'assignments'].includes(routePart)
                ? 'Gestión académica' : 'EduQuest');

    // Respeta el historial del usuario. Si llegó por enlace directo, utiliza un destino seguro.
    const previousView = () => {
        if (location.pathname.startsWith('/dashboard/staff/requests')) navigate('/dashboard', { state: { section: 'users' } });
        else if (location.pathname.startsWith('/dashboard/assignments/')) navigate('/dashboard', { state: { section: 'academic' } });
        else if (location.pathname.startsWith('/dashboard/my-subjects/')) navigate('/dashboard/my-subjects');
        else if (/^\/dashboard\/(students|teachers|preceptors|directors|invitations|careers|courses|subjects)(\/.*)?$/.test(location.pathname)) {
            navigate('/dashboard', { state: { section: /students|teachers|preceptors|directors|invitations/.test(location.pathname) ? 'users' : 'academic' } });
        } else {
            const idx = window.history.state?.idx;
            if (typeof idx === 'number' && idx > 0) navigate(-1);
            else navigate('/dashboard');
        }
    };

    const closeMobileMenu = () => {
        setMobileMenuOpen(false);
    };

    const handleLogout = async () => {
        setMobileMenuOpen(false);
        setProfileMenuOpen(false);
        try { await revokePushOnLogout(token); }
        catch (error) { console.warn('[EduQuest] No se pudo desvincular Push de este dispositivo:', error); }
        logoutContext();
    };

    const sidebarWidth = sidebarCollapsed
        ? 'lg:w-[88px]'
        : 'lg:w-[260px]';

    return (
        <BackgroundLayout variant="campus">
            <div className="eduquest-campus relative min-h-screen text-white">

                {/* CAPA OSCURA GENERAL */}
                <div className="pointer-events-none fixed inset-0 z-0 bg-[#071629]/20" />

                {/* HEADER SUPERIOR */}
                <header className="eq-campus-header sticky top-0 z-40 h-[76px] border-b border-[#35506c]/50 bg-[#14283F]/95 shadow-lg shadow-black/10 backdrop-blur-xl">
                    <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">

                        {/* IZQUIERDA */}
                        <div className="flex min-w-0 items-center gap-3">

                            {/* MENÚ MÓVIL */}
                            <button
                                type="button"
                                onClick={() => setMobileMenuOpen(true)}
                                aria-label="Abrir menú de navegación"
                                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-800/70 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white lg:hidden"
                            >
                                <Menu size={21} />
                            </button>

                            {/* LOGO */}
                            <Link
                                to="/dashboard"
                                onClick={closeMobileMenu}
                                className="hidden shrink-0 cursor-pointer items-center gap-3 sm:flex"
                                aria-label="Ir al panel principal"
                            >
                                <img
                                    src={logo}
                                    alt="EduQuest"
                                    className="h-11 w-auto max-w-[110px] object-contain sm:h-12"
                                />
                            </Link>

                            <div className="hidden h-8 w-px bg-slate-700/80 sm:block" />

                            <div className="min-w-0">
                                <p className="max-w-[200px] truncate text-[9px] font-semibold uppercase tracking-[0.09em] text-sky-400 sm:max-w-[400px] sm:text-[10px] sm:tracking-[0.14em]">
                                    {headerEyebrow}
                                </p>
                                <h1 className="mt-0.5 max-w-[165px] truncate text-xs font-bold text-white sm:max-w-[420px] sm:text-base" title={headerTitle}>
                                    {headerTitle}
                                </h1>
                            </div>
                        </div>

                        {/* DERECHA */}
                        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                            <InstallPwaButton compact />
                            <WebPushSettings compact />
                            <div className="hidden items-center gap-2 rounded-full border border-emerald-500/15 bg-emerald-500/5 px-3 py-1.5 text-xs text-emerald-300 xl:flex">
                                <ShieldCheck size={14} />
                                Sesión activa
                            </div>

                            {/* PERFIL DESPLEGABLE */}
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setProfileMenuOpen((prev) => !prev)
                                    }
                                    aria-expanded={profileMenuOpen}
                                    aria-label="Opciones de usuario"
                                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-transparent px-2 py-1.5 transition-colors hover:border-slate-700 hover:bg-slate-800/70"
                                >
                                    <UserAvatar user={user} />

                                    <div className="hidden min-w-0 text-left md:block">
                                        <p className="max-w-[170px] truncate text-sm font-semibold text-white">
                                            {fullName}
                                        </p>

                                        <p className="max-w-[170px] truncate text-xs text-slate-400">
                                            {displayRoles.length
                                                ? ROLE_LABELS[displayRoles[0]] ||
                                                displayLabel(displayRoles[0])
                                                : 'Usuario'}
                                        </p>
                                    </div>

                                    <ChevronDown
                                        size={16}
                                        className={`hidden text-slate-400 transition-transform md:block ${profileMenuOpen
                                                ? 'rotate-180'
                                                : ''
                                            }`}
                                    />
                                </button>

                                {profileMenuOpen && (
                                    <>
                                        <button
                                            type="button"
                                            aria-label="Cerrar menú de usuario"
                                            onClick={() =>
                                                setProfileMenuOpen(false)
                                            }
                                            className="fixed inset-0 z-40 cursor-default"
                                        />

                                        <div className="absolute right-0 top-full z-50 mt-3 w-[280px] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl shadow-black/50">

                                            <div className="border-b border-slate-800 p-4">
                                                <div className="flex items-center gap-3">
                                                    <UserAvatar
                                                        user={user}
                                                        size="large"
                                                    />

                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-semibold text-white">
                                                            {fullName}
                                                        </p>

                                                        <p className="mt-1 truncate text-xs text-slate-400">
                                                            {user?.email || 'Cuenta EduQuest'}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="mt-4 flex flex-wrap gap-1.5">
                                                    {displayRoles.map((role) => (
                                                        <span
                                                            key={role}
                                                            className="rounded-md border border-blue-500/20 bg-blue-500/10 px-2 py-1 text-[10px] font-medium text-blue-300"
                                                        >
                                                            {ROLE_LABELS[role] || displayLabel(role)}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="p-2">
                                                <Link
                                                    to="/dashboard/profile"
                                                    onClick={() =>
                                                        setProfileMenuOpen(false)
                                                    }
                                                    className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                                                >
                                                    <UserRound size={18} />
                                                    Mi perfil
                                                </Link>

                                                {canViewConfiguration && <Link
                                                    to="/dashboard/service-config"
                                                    onClick={() => setProfileMenuOpen(false)}
                                                    className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                                                >
                                                    <Settings2 size={18} />
                                                    Configuración
                                                </Link>}

                                                <button
                                                    type="button"
                                                    onClick={handleLogout}
                                                    className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-rose-400 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                                                >
                                                    <LogOut size={18} />
                                                    Cerrar sesión
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </header>

                {/* CUERPO PRINCIPAL */}
                <div className="relative z-10 flex min-h-[calc(100vh-76px)]">

                    {/* SIDEBAR ESCRITORIO */}
                    <aside
                        className={`eq-campus-sidebar sticky top-[76px] hidden h-[calc(100vh-76px)] shrink-0 flex-col border-r border-[#3e5b77]/40 bg-[#14283F]/95 backdrop-blur-xl transition-[width] duration-300 lg:flex ${sidebarWidth}`}
                    >
                        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">

                            {/* ENCABEZADO SIDEBAR */}
                            <div
                                className={`mb-5 flex items-center ${sidebarCollapsed
                                        ? 'justify-center'
                                        : 'justify-between px-2'
                                    }`}
                            >
                                {!sidebarCollapsed && (
                                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                                        Navegación
                                    </span>
                                )}

                                <button
                                    type="button"
                                    onClick={() =>
                                        setSidebarCollapsed((prev) => !prev)
                                    }
                                    title={
                                        sidebarCollapsed
                                            ? 'Expandir menú'
                                            : 'Contraer menú'
                                    }
                                    aria-label={
                                        sidebarCollapsed
                                            ? 'Expandir menú'
                                            : 'Contraer menú'
                                    }
                                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-800 hover:text-white"
                                >
                                    {sidebarCollapsed ? (
                                        <PanelLeftOpen size={19} />
                                    ) : (
                                        <PanelLeftClose size={19} />
                                    )}
                                </button>
                            </div>

                            {/* ENLACES */}
                            <nav
                                aria-label="Navegación principal"
                                className="space-y-1.5"
                            >
                                {visibleGroups.map((group, index) => (
                                    <div key={group.label} className={index === 0 ? '' : 'eq-side-divider mt-4 border-t border-slate-600/40 pt-4'}>
                                        {group.items.map(item => <SidebarLink key={item.to} {...item}
                                            unreadCount={item.to === '/dashboard/early-notices' ? unreadCount : 0}
                                            collapsed={sidebarCollapsed} />)}
                                    </div>
                                ))}
                            </nav>

                            <div className="mt-auto pt-6">

                                {canViewConfiguration && <div className="mb-2">
                                    <SidebarLink
                                        to="/dashboard/service-config"
                                        label="Configuración"
                                        Icon={Settings2}
                                        collapsed={sidebarCollapsed}
                                    />
                                </div>}

                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    title={
                                        sidebarCollapsed
                                            ? 'Cerrar sesión'
                                            : undefined
                                    }
                                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border border-rose-500/10 px-3 py-3 text-sm font-medium text-rose-400 transition-colors hover:border-rose-500/20 hover:bg-rose-500/10 ${sidebarCollapsed
                                            ? 'justify-center'
                                            : ''
                                        }`}
                                >
                                    <LogOut size={19} />

                                    {!sidebarCollapsed && (
                                        <span>Cerrar sesión</span>
                                    )}
                                </button>
                            </div>
                        </div>
                    </aside>

                    {/* CONTENIDO */}
                    <div className="flex min-w-0 flex-1 flex-col">

                        {/* BARRA DE UBICACIÓN */}
                        {!isRoot && (
                            <div className="eq-campus-breadcrumb border-b border-slate-700/40 bg-slate-950/30 px-4 py-3 backdrop-blur-sm sm:px-6 lg:px-8">
                                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                                    <button type="button" onClick={previousView}
                                        className="mr-3 inline-flex items-center gap-2 rounded-xl border-2 border-amber-200 bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:bg-amber-300 hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                        aria-label="Volver a la vista anterior">
                                        <ArrowLeft size={20} strokeWidth={3} /> Volver atrás
                                    </button>
                                    <Link
                                        to="/dashboard"
                                        className="inline-flex cursor-pointer items-center gap-2 text-slate-400 transition-colors hover:text-blue-300"
                                    >
                                        <LayoutDashboard size={15} />
                                        Panel principal
                                    </Link>

                                    <ChevronRight
                                        size={14}
                                        className="text-slate-600"
                                    />

                                    <span className="font-medium text-slate-200">
                                        {currentPage}
                                    </span>
                                </div>
                            </div>
                        )}

                        <main className="eq-campus-page mx-auto w-full max-w-[1700px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                            <Outlet context={{ updateDashboardHeader }} />
                        </main>
                        <footer className="eq-campus-footer mt-auto border-t border-[#4a647c]/40 bg-[#13283e]/80 px-5 py-5 text-xs text-slate-300 sm:px-8" aria-label="Pie de página de EduQuest">
                            <div className="mx-auto flex w-full max-w-[1700px] flex-wrap items-center justify-between gap-3">
                                <p><strong className="text-teal-300">EduQuest</strong> <span className="mx-2 text-slate-600">|</span> Plataforma educativa y actividades interactivas</p>
                                <p>© {new Date().getFullYear()} EduQuest · Entorno académico</p>
                            </div>
                        </footer>
                    </div>
                </div>

                {/* OVERLAY MÓVIL */}
                {mobileMenuOpen && (
                    <div className="fixed inset-0 z-50 lg:hidden">

                        <button
                            type="button"
                            onClick={closeMobileMenu}
                            aria-label="Cerrar navegación"
                            className="absolute inset-0 cursor-pointer bg-black/70 backdrop-blur-sm"
                        />

                        <aside className="eq-campus-sidebar absolute inset-y-0 left-0 flex w-[min(320px,88vw)] flex-col border-r border-slate-700 bg-slate-950 shadow-2xl">

                            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
                                <img
                                    src={logo}
                                    alt="EduQuest"
                                    className="h-12 w-auto object-contain"
                                />

                                <button
                                    type="button"
                                    onClick={closeMobileMenu}
                                    aria-label="Cerrar menú"
                                    className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                                >
                                    <X size={21} />
                                </button>
                            </div>

                            <div className="border-b border-slate-800 p-5">
                                <div className="flex items-center gap-3">
                                    <UserAvatar user={user} />

                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-white">
                                            {fullName}
                                        </p>

                                        <p className="truncate text-xs text-slate-400">
                                            {user?.email || 'Usuario EduQuest'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="min-h-0 flex-1 overflow-y-auto p-4">
                                <p className="mb-4 px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                                    Navegación
                                </p>

                                <nav className="space-y-1.5">
                                    {visibleGroups.map((group, index) => <div key={group.label} className={index ? 'eq-side-divider mt-5 border-t border-slate-700 pt-4' : ''}>
                                        {group.items.map(item => <SidebarLink key={item.to} {...item}
                                            unreadCount={item.to === '/dashboard/early-notices' ? unreadCount : 0}
                                            onNavigate={closeMobileMenu} />)}
                                    </div>)}
                                </nav>
                            </div>

                            <div className="border-t border-slate-800 p-4">
                                {canViewConfiguration && <SidebarLink
                                    to="/dashboard/service-config"
                                    label="Configuración"
                                    Icon={Settings2}
                                    onNavigate={closeMobileMenu}
                                />}
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-sm font-medium text-rose-400 hover:bg-rose-500/10"
                                >
                                    <LogOut size={18} />
                                    Cerrar sesión
                                </button>
                            </div>
                        </aside>
                    </div>
                )}
            </div>
        </BackgroundLayout>
    );
}
