import { pool } from '../config/database';
import { config } from '../config';

const migrations = `
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'viewer',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_role CHECK (role IN ('admin', 'editor', 'viewer'))
);

-- Dashboards table
CREATE TABLE IF NOT EXISTS dashboards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT '',
  layout JSONB NOT NULL DEFAULT '{"widgets":[]}',
  config JSONB NOT NULL DEFAULT '{}',
  is_public BOOLEAN DEFAULT FALSE,
  password_hash VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Dashboard shares (RBAC)
CREATE TABLE IF NOT EXISTS dashboard_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission VARCHAR(20) NOT NULL DEFAULT 'view',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_dashboard_user UNIQUE (dashboard_id, user_id),
  CONSTRAINT valid_permission CHECK (permission IN ('view', 'edit', 'admin'))
);

-- Data sources table
CREATE TABLE IF NOT EXISTS data_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(50) NOT NULL,
  config JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_datasource_type CHECK (type IN ('sql', 'rest', 'csv', 'iot'))
);

-- Data queries table
CREATE TABLE IF NOT EXISTS data_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  data_source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  query_text TEXT NOT NULL,
  parameters JSONB DEFAULT '[]',
  refresh_interval INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Widget types (pre-built library)
CREATE TABLE IF NOT EXISTS widget_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  display_name VARCHAR(255) NOT NULL,
  config_schema JSONB NOT NULL,
  icon VARCHAR(50) NOT NULL
);

-- Widgets table
CREATE TABLE IF NOT EXISTS widgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
  widget_type_id UUID NOT NULL REFERENCES widget_types(id),
  data_query_id UUID REFERENCES data_queries(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  config JSONB NOT NULL DEFAULT '{}',
  position JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- AI analyses table
CREATE TABLE IF NOT EXISTS ai_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  widget_id UUID REFERENCES widgets(id) ON DELETE CASCADE,
  dashboard_id UUID REFERENCES dashboards(id) ON DELETE CASCADE,
  analysis_type VARCHAR(50) NOT NULL,
  result JSONB NOT NULL,
  generated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_analysis_type CHECK (analysis_type IN ('anomaly', 'forecast', 'insight'))
);

-- Audit logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id UUID,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_dashboards_owner_id ON dashboards(owner_id);
CREATE INDEX IF NOT EXISTS idx_dashboard_shares_dashboard_id ON dashboard_shares(dashboard_id);
CREATE INDEX IF NOT EXISTS idx_dashboard_shares_user_id ON dashboard_shares(user_id);
CREATE INDEX IF NOT EXISTS idx_data_sources_owner_id ON data_sources(owner_id);
CREATE INDEX IF NOT EXISTS idx_data_queries_data_source_id ON data_queries(data_source_id);
CREATE INDEX IF NOT EXISTS idx_widgets_dashboard_id ON widgets(dashboard_id);
CREATE INDEX IF NOT EXISTS idx_ai_analyses_widget_id ON ai_analyses(widget_id);
CREATE INDEX IF NOT EXISTS idx_ai_analyses_dashboard_id ON ai_analyses(dashboard_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_dashboards_updated_at ON dashboards;
CREATE TRIGGER update_dashboards_updated_at BEFORE UPDATE ON dashboards
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_data_sources_updated_at ON data_sources;
CREATE TRIGGER update_data_sources_updated_at BEFORE UPDATE ON data_sources
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_data_queries_updated_at ON data_queries;
CREATE TRIGGER update_data_queries_updated_at BEFORE UPDATE ON data_queries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_widgets_updated_at ON widgets;
CREATE TRIGGER update_widgets_updated_at BEFORE UPDATE ON widgets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
`;

async function migrate() {
  console.log('Running database migrations...');
  
  try {
    await pool.query(migrations);
    
    // Seed default widget types
    await seedWidgetTypes();
    
    console.log('Migrations completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

async function seedWidgetTypes() {
  const widgetTypes = [
    {
      name: 'line_chart',
      display_name: 'Line Chart',
      icon: 'chart-line',
      config_schema: {
        type: 'object',
        properties: {
          colors: { type: 'array', items: { type: 'string' } },
          xAxis: { type: 'string' },
          yAxis: { type: 'string' },
          series: { type: 'array', items: { type: 'string' } },
          aggregation: { type: 'string', enum: ['sum', 'avg', 'count', 'min', 'max'] },
          showLegend: { type: 'boolean' },
          showGrid: { type: 'boolean' }
        }
      }
    },
    {
      name: 'bar_chart',
      display_name: 'Bar Chart',
      icon: 'chart-bar',
      config_schema: {
        type: 'object',
        properties: {
          colors: { type: 'array', items: { type: 'string' } },
          xAxis: { type: 'string' },
          yAxis: { type: 'string' },
          series: { type: 'array', items: { type: 'string' } },
          aggregation: { type: 'string', enum: ['sum', 'avg', 'count', 'min', 'max'] },
          horizontal: { type: 'boolean' }
        }
      }
    },
    {
      name: 'pie_chart',
      display_name: 'Pie Chart',
      icon: 'chart-pie',
      config_schema: {
        type: 'object',
        properties: {
          colors: { type: 'array', items: { type: 'string' } },
          labelField: { type: 'string' },
          valueField: { type: 'string' },
          showLegend: { type: 'boolean' }
        }
      }
    },
    {
      name: 'table',
      display_name: 'Table',
      icon: 'table',
      config_schema: {
        type: 'object',
        properties: {
          columns: { type: 'array', items: { type: 'string' } },
          pageSize: { type: 'number' },
          sortable: { type: 'boolean' },
          filterable: { type: 'boolean' }
        }
      }
    },
    {
      name: 'number',
      display_name: 'Number Card',
      icon: 'hashtag',
      config_schema: {
        type: 'object',
        properties: {
          valueField: { type: 'string' },
          format: { type: 'string' },
          prefix: { type: 'string' },
          suffix: { type: 'string' },
          aggregation: { type: 'string', enum: ['sum', 'avg', 'count', 'min', 'max'] }
        }
      }
    },
    {
      name: 'gauge',
      display_name: 'Gauge',
      icon: 'gauge',
      config_schema: {
        type: 'object',
        properties: {
          valueField: { type: 'string' },
          min: { type: 'number' },
          max: { type: 'number' },
          thresholds: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                value: { type: 'number' },
                color: { type: 'string' }
              }
            }
          }
        }
      }
    }
  ];

  for (const widgetType of widgetTypes) {
    await pool.query(
      `INSERT INTO widget_types (name, display_name, config_schema, icon)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (name) DO UPDATE SET
       display_name = EXCLUDED.display_name,
       config_schema = EXCLUDED.config_schema,
       icon = EXCLUDED.icon`,
      [widgetType.name, widgetType.display_name, JSON.stringify(widgetType.config_schema), widgetType.icon]
    );
  }
  
  console.log('Seeded widget types');
}

migrate();
