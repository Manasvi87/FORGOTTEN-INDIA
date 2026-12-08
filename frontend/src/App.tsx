import React, { useState } from 'react';
import { Footer } from './components/Footer';
import { LoadingSplash } from './components/LoadingSplash';
import { Navbar, PageId } from './components/Navbar';
import { TEXT_COLLECTIONS } from './data/texts';
import { TRADITIONS } from './data/traditions';
import { ArchiveDataProvider } from './i18n/ArchiveDataContext';
import { AuthProvider } from './i18n/AuthContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { LivingStoriesProvider } from './i18n/LivingStoriesContext';
import { AskGuidePage } from './pages/AskGuidePage';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { TextsPage } from './pages/TextsPage';
import { TodaysDebatePage } from './pages/TodaysDebatePage';
import { TraditionsPage } from './pages/TraditionsPage';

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

          <main className="main-canvas">
            {activePage === 'home' ? (
              <HomePage
                onNavigate={handleNavigate}
                onSelectTradition={(id) => setSelectedTraditionId(id)}
              />
            ) : (
              <div className="inner-page-shell">
                <div className="page-container">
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
