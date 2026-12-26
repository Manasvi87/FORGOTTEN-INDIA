import React, { Suspense, lazy, useState } from 'react';
import { Footer } from './components/Footer';
import { LoadingSplash } from './components/LoadingSplash';
import { Navbar, PageId } from './components/Navbar';
import { SiteLanguageBar } from './components/SiteLanguageBar';
import { TEXT_COLLECTIONS } from './data/texts';
import { TRADITIONS } from './data/traditions';
import { ArchiveDataProvider } from './i18n/ArchiveDataContext';
import { AuthProvider } from './i18n/AuthContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { LivingStoriesProvider } from './i18n/LivingStoriesContext';
import { HomePage } from './pages/HomePage';

const AskGuidePage = lazy(() =>
  import('./pages/AskGuidePage').then((m) => ({ default: m.AskGuidePage }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const SearchPage = lazy(() =>
  import('./pages/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const TextsPage = lazy(() =>
  import('./pages/TextsPage').then((m) => ({ default: m.TextsPage }))
);
const TodaysDebatePage = lazy(() =>
  import('./pages/TodaysDebatePage').then((m) => ({ default: m.TodaysDebatePage }))
);
const TraditionsPage = lazy(() =>
  import('./pages/TraditionsPage').then((m) => ({ default: m.TraditionsPage }))
);

export const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);
  const [activePage, setActivePage] = useState<PageId>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTraditionId, setSelectedTraditionId] = useState(TRADITIONS[0].id);
  const [selectedCollectionId, setSelectedCollectionId] = useState(TEXT_COLLECTIONS[0].id);
  const [openReaderSignal, setOpenReaderSignal] = useState(0);

  const openCollectionInReader = (id: string) => {
    setSelectedCollectionId(id);
    setOpenReaderSignal((prev) => prev + 1);
    handleNavigate('texts');
  };

  const handleNavigate = (page: PageId) => {
    if (page !== 'search' && searchQuery) {
      setSearchQuery('');
    }
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim().length > 0) {
      setActivePage('search');
    } else if (activePage === 'search') {
      setActivePage('home');
    }
  };

  return (
    <LanguageProvider>
      <ArchiveDataProvider>
        <AuthProvider>
        <LivingStoriesProvider>
          {showSplash && <LoadingSplash onFinished={() => setShowSplash(false)} />}
          <div className={`app-shell ${showSplash ? 'app-shell--splash-active' : ''}`}>
          <Navbar
            activePage={activePage}
            onNavigate={handleNavigate}
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            onSearchSubmit={() => setActivePage('search')}
          />

          <SiteLanguageBar />

          <main className="main-canvas">
            {activePage === 'home' ? (
              <HomePage
                onNavigate={handleNavigate}
                onSelectTradition={(id) => setSelectedTraditionId(id)}
              />
            ) : (
              <div className="inner-page-shell">
                <div className="page-container">
                  <Suspense
                    fallback={
                      <div className="archive-sync-card" role="status" aria-live="polite">
                        <span className="muted-meta">Loading page...</span>
                      </div>
                    }
                  >
                    {activePage === 'traditions' && (
                      <TraditionsPage
                        selectedTraditionId={selectedTraditionId}
                        onSelectTradition={setSelectedTraditionId}
                      />
                    )}

                    {activePage === 'texts' && (
                      <TextsPage
                        selectedCollectionId={selectedCollectionId}
                        onSelectCollection={setSelectedCollectionId}
                        openReaderSignal={openReaderSignal}
                      />
                    )}

                    {activePage === 'ask-guide' && <AskGuidePage />}

                    {activePage === 'todays-debate' && <TodaysDebatePage />}

                    {activePage === 'auth' && <AuthPage onBackHome={() => handleNavigate('home')} />}

                    {activePage === 'search' && (
                      <SearchPage
                        query={searchQuery}
                        onOpenTradition={(id) => {
                          setSelectedTraditionId(id);
                          handleNavigate('traditions');
                        }}
                        onOpenCollection={openCollectionInReader}
                        onOpenDebate={() => handleNavigate('todays-debate')}
                      />
                    )}
                  </Suspense>
                </div>
              </div>
            )}
          </main>

          <Footer
            showDirectory={activePage === 'home'}
            onNavigate={handleNavigate}
            onOpenCollection={openCollectionInReader}
          />
        </div>
        </LivingStoriesProvider>
        </AuthProvider>
      </ArchiveDataProvider>
    </LanguageProvider>
  );
};

export default App;
