/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {Suspense, lazy} from 'react';
import {StudioProvider, useStudio} from './context/StudioContext';
import {Layout} from './components/Layout';
import {Dashboard} from './components/Dashboard';

const PhotoStudio = lazy(() =>
  import('./components/PhotoStudio').then((m) => ({default: m.PhotoStudio}))
);
const VideoStudio = lazy(() =>
  import('./components/VideoStudio').then((m) => ({default: m.VideoStudio}))
);
const DrawingStudio = lazy(() =>
  import('./components/DrawingStudio').then((m) => ({default: m.DrawingStudio}))
);
const StudiesHub = lazy(() =>
  import('./components/StudiesHub').then((m) => ({default: m.StudiesHub}))
);
const LibraryCollage = lazy(() =>
  import('./components/LibraryCollage').then((m) => ({default: m.LibraryCollage}))
);
const CanonRConnect = lazy(() =>
  import('./components/CanonRConnect').then((m) => ({default: m.CanonRConnect}))
);
const Academy = lazy(() =>
  import('./components/Academy').then((m) => ({default: m.Academy}))
);
const SettingsPanel = lazy(() =>
  import('./components/SettingsAbout').then((m) => ({default: m.SettingsPanel}))
);
const AboutPanel = lazy(() =>
  import('./components/SettingsAbout').then((m) => ({default: m.AboutPanel}))
);

const StudioFallback: React.FC = () => (
  <div className="min-h-[320px] flex items-center justify-center">
    <div
      className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
      style={{borderColor: 'var(--studio-accent)', borderTopColor: 'transparent'}}
    />
  </div>
);

const StudioRouter: React.FC = () => {
  const {section} = useStudio();

  return (
    <Suspense fallback={<StudioFallback />}>
      {section === 'inicio' && <Dashboard />}
      {section === 'fotos' && <PhotoStudio />}
      {section === 'video' && <VideoStudio />}
      {section === 'dibujo' && <DrawingStudio />}
      {section === 'estudios' && <StudiesHub />}
      {section === 'biblioteca' && <LibraryCollage />}
      {section === 'camaras' && <CanonRConnect />}
      {section === 'academia' && <Academy />}
      {section === 'ajustes' && <SettingsPanel />}
      {section === 'acerca' && <AboutPanel />}
    </Suspense>
  );
};

export default function App() {
  return (
    <StudioProvider>
      <Layout>
        <StudioRouter />
      </Layout>
    </StudioProvider>
  );
}
