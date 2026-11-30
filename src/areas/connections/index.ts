// @abpjs/ui/connections: AbpConnections' screens, the site's and a scope's connections to outside systems and each
// person's own sign-ins. See README.md for the server version, the rights, the slots and the page.

export { connectionsPages, type ConnectionsPageOptions } from './pages';
export { ConnectionsScreen, type ConnectionsScreenProps } from './ConnectionsScreen';
export { MyConnectionsPanel, type MyConnectionsPanelProps } from './MyConnectionsPanel';
export { ConnectionCallback, type ConnectionCallbackProps } from './ConnectionCallback';
export { useConnectionsTexts } from './texts';
export { RETURN_KEY, safeReturn, scopeQuery } from './types';
export type { Connection, ConnectionChange, ConnectionKind, ConnectionSetting, PersonalConnection } from './types';
