import { useEffect, useMemo, useState } from 'react';
import { Alert, App as AntApp, Button, ConfigProvider, Drawer, Empty, Grid, Layout, Menu, Segmented, theme } from 'antd';
import { ApartmentOutlined, BankOutlined, EyeOutlined, HomeOutlined, MenuOutlined, PauseOutlined, ShopOutlined, SlidersOutlined, TagOutlined, TeamOutlined } from '@ant-design/icons';
import ptPT from 'antd/locale/pt_PT';
import type { GameView, Prefs, UpdateState } from '../../shared/types.ts';
import { eur } from '../../shared/labels.ts';
import { act, useClockKeys, useSnapshot } from '../../shared/client.ts';
import { Finance } from './Finance.tsx';
import { Pricing } from './Pricing.tsx';
import { Rooms } from './Rooms.tsx';
import { Team } from './Team.tsx';
import { Facilities } from './Facilities.tsx';
import { Settings } from './Settings.tsx';
import { Configure } from './Configure.tsx';

export type Run = (type: string, payload?: object) => Promise<boolean>;
const PAGES = [
  { key: 'financas', icon: <BankOutlined />, label: 'Finanças' },
  { key: 'precos', icon: <TagOutlined />, label: 'Preços e reservas' },
  { key: 'quartos', icon: <ApartmentOutlined />, label: 'Quartos' },
  { key: 'equipa', icon: <TeamOutlined />, label: 'Equipa' },
  { key: 'instalacoes', icon: <ShopOutlined />, label: 'Instalações' },
  { key: 'configurar', icon: <SlidersOutlined />, label: 'Configurar hotel' },
  { key: 'definicoes', icon: <EyeOutlined />, label: 'Visão e ritmo' },
];

/** Mesmas cores do front-end principal, passadas ao Ant Design. */
function antTheme(p: Prefs) {
  const dark = p.theme === 'escuro', hc = p.contrast;
  const c = dark
    ? { page: hc ? '#000000' : '#0d1216', surface: hc ? '#000000' : '#161e24', raised: hc ? '#1c1c1c' : '#222d35', ink: hc ? '#ffffff' : '#f6f3ea', ink2: hc ? '#ffffff' : '#c9d2d6', line: hc ? '#ffffff' : '#6c7f8b' }
    : { page: hc ? '#ffffff' : '#eaeff1', surface: '#ffffff', raised: hc ? '#e6e6e6' : '#dfe7ea', ink: hc ? '#000000' : '#0b1920', ink2: hc ? '#000000' : '#33434b', line: hc ? '#000000' : '#62727b' };
  const fs = Math.round(18 * p.fontScale);
  return {
    algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      fontFamily: "'Atkinson Hyperlegible Next', 'Segoe UI', system-ui, sans-serif", fontSize: fs, controlHeight: Math.round(46 * p.fontScale), controlHeightSM: Math.round(38 * p.fontScale),
      colorPrimary: c.ink, colorTextLightSolid: c.page, colorInfo: dark ? '#8cc8ff' : '#0b4a8a', colorLink: c.ink,
      colorText: c.ink, colorTextSecondary: c.ink2, colorTextTertiary: c.ink2, colorTextDescription: c.ink2, colorTextPlaceholder: c.ink2, colorTextDisabled: c.ink2,
      colorBgBase: c.surface, colorBgContainer: c.surface, colorBgElevated: c.surface, colorBgLayout: c.page, colorBorder: c.line, colorBorderSecondary: c.line,
      colorError: dark ? '#ffa399' : '#931414', colorSuccess: dark ? '#7fdc8f' : '#0a5a1c', borderRadius: 8, lineWidth: 1, motion: !p.calm, controlOutline: dark ? '#ffe066' : '#b3009e',
    },
    components: {
      Menu: { itemSelectedBg: c.ink, itemSelectedColor: c.page, itemHeight: Math.round(50 * p.fontScale), iconSize: Math.round(20 * p.fontScale), itemBg: c.surface },
      Layout: { siderBg: c.surface, headerBg: c.surface, bodyBg: c.page },
      Segmented: { itemSelectedBg: c.ink, itemSelectedColor: c.page, trackBg: c.raised, itemColor: c.ink },
      Table: { headerBg: c.raised, headerColor: c.ink, borderColor: c.line },
      Switch: { colorTextQuaternary: c.line, colorTextTertiary: c.line, handleBg: c.surface },
      Slider: { railBg: c.line, railHoverBg: c.line, trackBg: c.ink, trackHoverBg: c.ink, handleColor: c.ink, handleSize: 18, handleSizeHover: 20, railSize: 6 },
      Button: { primaryShadow: 'none', defaultShadow: 'none', colorPrimary: c.ink, primaryColor: c.page },
      Tag: { fontSizeSM: Math.round(17 * p.fontScale), defaultBg: c.raised, defaultColor: c.ink },
    },
  };
}

export function App() {
  const snap = useSnapshot();
  const key = JSON.stringify(snap?.prefs);
  const cfg = useMemo(() => snap && antTheme(snap.prefs), [key]);
  if (!snap || !cfg) return null;
  return (
    <ConfigProvider theme={cfg} locale={ptPT}>
      <AntApp message={{ duration: 5 }}>
        {snap.game ? <Office g={snap.game} prefs={snap.prefs} update={snap.update} /> : <Empty style={{ paddingTop: 120 }} description="Nenhum hotel aberto."><Button type="primary" href="/">Escolher um hotel</Button></Empty>}
      </AntApp>
    </ConfigProvider>
  );
}

const current = () => { const h = location.hash.slice(1); return PAGES.some((p) => p.key === h) ? h : 'financas'; };

function Office({ g, prefs, update }: { g: GameView; prefs: Prefs; update: UpdateState | null }) {
  const { message } = AntApp.useApp();
  const wide = Grid.useBreakpoint().lg && prefs.fontScale < 1.5;
  const [page, setPage] = useState(current);
  const [menu, setMenu] = useState(false);
  useEffect(() => { const f = () => setPage(current()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useClockKeys(g.speed, !g.event && !g.report);
  const run: Run = async (type, payload) => {
    const r = await act(type, payload);
    if (r.message) void (r.ok ? message.success(r.message) : message.error(r.message));
    return r.ok;
  };
  const nav = <Menu mode="inline" style={{ border: 0 }} selectedKeys={[page]} items={[{ key: 'hotel', icon: <HomeOutlined />, label: 'Voltar ao hotel' }, { type: 'divider' }, ...PAGES]}
    onClick={({ key }) => { setMenu(false); if (key === 'hotel') location.href = '/'; else location.hash = key; }} />;
  const props = { g, run };
  return (
    <Layout style={{ minHeight: '100vh' }}>
      {wide && <Layout.Sider width={270} style={{ borderRight: '2px solid var(--line)', position: 'sticky', top: 0, height: '100vh', overflow: 'auto', padding: '12px 4px' }}>{nav}</Layout.Sider>}
      <Layout>
        <header className="bar">
          {!wide && <Button icon={<MenuOutlined />} onClick={() => setMenu(true)}>Menu</Button>}
          <span><strong>{g.clock}</strong> {g.weekday}, {g.dateLabel}</span>
          <Segmented aria-label="Velocidade" value={g.speed} onChange={(v) => run('speed', { value: v })}
            options={[{ value: 0, label: 'Pausa', icon: <PauseOutlined /> }, { value: 1, label: 'Normal' }, { value: 2, label: 'Rápido' }]} />
          <span className="cash">Em caixa <strong className={g.cash < 0 ? 'neg' : ''}>{eur(g.cash)}</strong></span>
        </header>
        <Drawer open={menu} onClose={() => setMenu(false)} placement="left" title="Gestão">{nav}</Drawer>
        <Layout.Content className="content">
          {(g.event || g.report || g.over) && <Alert type="warning" showIcon title={g.event ? `Precisa da sua decisão: ${g.event.title}` : 'O dia fechou. O tempo está parado à sua espera.'} action={<Button type="primary" href="/">Ir ao hotel</Button>} />}
          {page === 'financas' && <Finance {...props} />}
          {page === 'precos' && <Pricing {...props} />}
          {page === 'quartos' && <Rooms {...props} />}
          {page === 'equipa' && <Team {...props} />}
          {page === 'instalacoes' && <Facilities {...props} />}
          {page === 'configurar' && <Configure {...props} />}
          {page === 'definicoes' && <Settings {...props} prefs={prefs} update={update} />}
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
