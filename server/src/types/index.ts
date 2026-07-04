export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: 'admin' | 'editor' | 'viewer';
  createdAt: Date;
  updatedAt: Date;
}

export interface Dashboard {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  layout: GridLayout;
  config: DashboardConfig;
  isPublic: boolean;
  passwordHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface GridLayout {
  widgets: WidgetPosition[];
}

export interface WidgetPosition {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DashboardConfig {
  refreshInterval?: number;
  theme?: string;
}

export interface DashboardShare {
  id: string;
  dashboardId: string;
  userId: string;
  permission: 'view' | 'edit' | 'admin';
  createdAt: Date;
}

export interface DataSource {
  id: string;
  ownerId: string;
  name: string;
  type: 'sql' | 'rest' | 'csv' | 'iot';
  config: DataSourceConfig;
  createdAt: Date;
  updatedAt: Date;
}

export interface DataSourceConfig {
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
  ssl?: boolean;
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  filePath?: string;
  broker?: string;
  topic?: string;
}

export interface DataQuery {
  id: string;
  dataSourceId: string;
  name: string;
  queryText: string;
  parameters?: QueryParameter[];
  refreshInterval: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface QueryParameter {
  name: string;
  type: 'string' | 'number' | 'date' | 'boolean';
  defaultValue?: any;
}

export interface WidgetType {
  id: string;
  name: string;
  displayName: string;
  configSchema: Record<string, any>;
  icon: string;
}

export interface Widget {
  id: string;
  dashboardId: string;
  widgetTypeId: string;
  dataQueryId: string | null;
  title: string;
  config: WidgetConfig;
  position: WidgetPosition;
  createdAt: Date;
  updatedAt: Date;
}

export interface WidgetConfig {
  colors?: string[];
  xAxis?: string;
  yAxis?: string;
  series?: string[];
  aggregation?: 'sum' | 'avg' | 'count' | 'min' | 'max';
  format?: string;
  showLegend?: boolean;
  showGrid?: boolean;
  thresholds?: Threshold[];
}

export interface Threshold {
  value: number;
  color: string;
  label?: string;
}

export interface AIAnalysis {
  id: string;
  widgetId: string | null;
  dashboardId: string;
  analysisType: 'anomaly' | 'forecast' | 'insight';
  result: AIAnalysisResult;
  generatedAt: Date;
}

export interface AIAnalysisResult {
  type: string;
  data: any;
  summary?: string;
  alerts?: AIAlert[];
}

export interface AIAlert {
  severity: 'info' | 'warning' | 'critical';
  message: string;
  timestamp: Date;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, any>;
  createdAt: Date;
}

export interface AuthPayload {
  token: string;
  refreshToken: string;
  user: User;
}
