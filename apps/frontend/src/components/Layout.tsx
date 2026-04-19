import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import SidebarLeft from './SidebarLeft';
import SidebarRight from './SidebarRight';
import Breadcrumbs from './Breadcrumbs';
import socket from '../socket';
import ConflictResolutionModal from './ConflictResolutionModal';
import RegisterCattleModal from './RegisterCattleModal';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [conflictData, setConflictData] = React.useState<any>(null);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = React.useState(false);
  const [modalIsUpdate, setModalIsUpdate] = React.useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleNfcData = (data: any) => {
      console.log("[LAYOUT] NFC Scan Received:", data);
      
      if (!data.found) {
        // Tag is entirely new or not in DB, trigger registration
        window.dispatchEvent(new CustomEvent('open-register-modal', { 
          detail: { uid: data.uid, ...data.cardData, isUpdate: false } 
        }));
      } else {
        // Tag is in DB, check for basic fields discrepancy
        const cData = data.cardData || {};
        const dData = data.dbData || {};
        
        const isMatch = 
          String(cData.name || '').toLowerCase().trim() === String(dData.name || '').toLowerCase().trim() &&
          String(cData.internalId || '').toLowerCase().trim() === String(dData.internalId || '').toLowerCase().trim() &&
          String(cData.breed || '').toLowerCase().trim() === String(dData.breed || '').toLowerCase().trim() &&
          String(cData.age || 0) === String(dData.age || 0) &&
          String(cData.weight || 0) === String(dData.weight || 0) &&
          String(cData.status || 'Healthy').toLowerCase() === String(dData.status || 'Healthy').toLowerCase();

        if (isMatch) {
          // Perfectly synced! Just open its dashboard
          navigate(`/inventory/${dData._id}`);
        } else {
          // Conflict detected, pop up resolution modal
          setConflictData(data);
        }
      }
    };

    const handleCloseSidebar = () => setIsMobileMenuOpen(false);
    window.addEventListener('close-sidebar', handleCloseSidebar);

    const handleOpenRegisterModal = (e: any) => {
      setModalIsUpdate(!!e.detail?.isUpdate);
      setIsRegisterModalOpen(true);
    };
    window.addEventListener('open-register-modal', handleOpenRegisterModal);

    socket.on('nfc:data', handleNfcData);
    return () => {
      window.removeEventListener('close-sidebar', handleCloseSidebar);
      window.removeEventListener('open-register-modal', handleOpenRegisterModal);
      socket.off('nfc:data', handleNfcData);
    };
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-white select-none relative">
      {/* Sidebar Mobile Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/50 z-40 backdrop-blur-sm"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar - Hidden on mobile by default */}
      <div className={`
        fixed lg:relative inset-y-0 left-0 z-50 transform 
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} 
        lg:translate-x-0 transition-transform duration-300 ease-in-out
      `}>
        <SidebarLeft />
      </div>
      
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <div className="lg:hidden flex items-center justify-between p-4 bg-slate-900 text-white border-b-2 border-slate-700 h-16 shrink-0">
          <div className="flex items-center space-x-3">
             <button 
               onClick={() => setIsMobileMenuOpen(true)}
               className="p-2 hover:bg-slate-800 border-2 border-slate-700"
             >
               <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
               </svg>
             </button>
             <h1 className="text-sm font-black uppercase tracking-tighter">CattleWand</h1>
          </div>
          <div className="w-8 h-8 bg-blue-500 flex items-center justify-center font-bold">R</div>
        </div>

        {/* Top Breadcrumbs - Hidden on small mobile if needed, but keeping for now */}
        <Breadcrumbs />
        
        {/* Main Content Area */}
        <main 
          key={location.key}
          className="flex-1 overflow-y-auto bg-slate-100 p-4 lg:p-8 custom-scrollbar"
        >
          {children}
        </main>
      </div>
      
      {/* Right Sidebar - Desktop only or bottom sheet for mobile?
          Keeping as Desktop only for now, can be reached via a button later if needed. */}
      <div className="hidden xl:block">
        <SidebarRight />
      </div>

      {conflictData && (
        <ConflictResolutionModal 
          isOpen={true}
          onClose={() => setConflictData(null)}
          uid={conflictData.uid}
          cardData={conflictData.cardData}
          dbData={conflictData.dbData}
          onResolve={() => {
            setConflictData(null);
            navigate(`/inventory/${conflictData.dbData._id}`);
          }}
        />
      )}

      <RegisterCattleModal 
        isOpen={isRegisterModalOpen} 
        onClose={() => setIsRegisterModalOpen(false)} 
        onSuccess={() => window.dispatchEvent(new Event('cattle-registered'))} 
        isUpdate={modalIsUpdate}
      />
    </div>
  );
};

export default Layout;
