import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const Breadcrumbs: React.FC = () => {
  const location = useLocation();
  const paths = location.pathname.split('/').filter(p => p !== '');
  
  return (
    <nav className="flex items-center space-x-2 text-sm text-slate-500 font-bold bg-white border-b-2 border-slate-200 px-8 py-3 w-full">
      <Link to="/" className="hover:text-blue-600 flex items-center">
        <Home size={16} />
      </Link>
      
      {paths.length > 0 && <ChevronRight size={14} className="text-slate-300" />}
      
      {paths.map((path, index) => {
        const to = `/${paths.slice(0, index + 1).join('/')}`;
        const isLast = index === paths.length - 1;
        
        return (
          <React.Fragment key={path}>
            {isLast ? (
              <span className="text-slate-800 uppercase tracking-wide">{path.replace(/-/g, ' ')}</span>
            ) : (
              <Link to={to} className="hover:text-blue-600 capitalize">
                {path.replace(/-/g, ' ')}
              </Link>
            )}
            {!isLast && <ChevronRight size={14} className="text-slate-300" />}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export default Breadcrumbs;
