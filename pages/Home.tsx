
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Key, Search, Building, MapPin, BedDouble, Ruler, Youtube, Briefcase } from 'lucide-react';
import { getProperties } from '../services/storageService';
import { Property } from '../types';

const Home: React.FC = () => {
  const [featuredProperties, setFeaturedProperties] = useState<Property[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    // Fetch properties marked as featured AND Approved, limit to 6
    const allProps = getProperties();
    // Filter ensures Inactive/Pending properties don't show up even if isFeatured is true
    const featured = allProps.filter(p => p.isFeatured && p.status === 'APPROVED').slice(0, 6);
    setFeaturedProperties(featured);
  }, []);

  return (
    <div className="relative min-h-[calc(100vh-96px)] flex flex-col justify-start w-full overflow-hidden">
      
      {/* Background Image Container */}
      <div className="absolute inset-0 z-0">
         <img 
            src="https://images.unsplash.com/photo-1483729558449-99ef09a8c325?q=80&w=2000&auto=format&fit=crop"
            alt="Barra da Tijuca"
            className="w-full h-full object-cover animate-in fade-in duration-1000"
         />
         
         {/* Gradiente para leitura do texto */}
         <div className="absolute inset-0 bg-gradient-to-b from-navy-900/60 via-navy-900/30 to-navy-900/90 backdrop-blur-[1px]"></div>
      </div>

      {/* Main Content - Relative z-10 to sit above the image */}
      <div className="relative z-10 w-full flex flex-col items-center pt-16 md:pt-24 pb-16 px-4">
        
        {/* Hero Text */}
        <div className="text-center max-w-4xl mx-auto mb-20 animate-in fade-in slide-in-from-bottom-4 duration-1000">
          <h1 className="text-4xl md:text-6xl font-serif font-bold text-white mb-6 leading-tight drop-shadow-2xl shadow-black">
            Ponto de encontro para <br/>
            <span className="text-gold-500 italic drop-shadow-md">negócios imobiliários</span> na Barra.
          </h1>
          <p className="text-lg md:text-2xl text-white mb-10 max-w-2xl mx-auto font-medium tracking-wide drop-shadow-lg shadow-black bg-navy-900/20 p-2 rounded backdrop-blur-[2px] inline-block">
            Conectamos proprietários e compradores com exclusividade, discrição e a sofisticação que você merece.
          </p>

          <div className="flex flex-col md:flex-row flex-wrap items-center justify-center gap-4 md:gap-6">
            <Link 
              to="/vender" 
              className="group w-full md:w-auto px-8 py-4 bg-gold-500 hover:bg-gold-400 text-navy-900 font-bold rounded-sm shadow-xl hover:shadow-2xl transition-all transform hover:-translate-y-1 flex items-center justify-center space-x-3 text-sm md:text-base tracking-wider uppercase border border-gold-400"
            >
              <Key className="h-5 w-5" />
              <span>Quero Vender</span>
            </Link>

            <Link 
              to="/parceiro" 
              className="group w-full md:w-auto px-8 py-4 bg-navy-800 hover:bg-navy-900 border border-gold-500 text-gold-500 font-bold rounded-sm shadow-xl hover:shadow-2xl transition-all transform hover:-translate-y-1 flex items-center justify-center space-x-3 text-sm md:text-base tracking-wider uppercase"
            >
              <Briefcase className="h-5 w-5" />
              <span>Corretor Parceiro</span>
            </Link>

            <Link 
              to="/comprar" 
              state={{ showAll: true }}
              className="group w-full md:w-auto px-8 py-4 bg-white hover:bg-slate-50 text-navy-900 font-bold rounded-sm shadow-xl hover:shadow-2xl transition-all transform hover:-translate-y-1 flex items-center justify-center space-x-3 text-sm md:text-base tracking-wider uppercase"
            >
              <Building className="h-5 w-5" />
              <span>Ver Imóveis Disponíveis</span>
            </Link>
            
            <Link 
              to="/comprar" 
              className="group w-full md:w-auto px-8 py-4 bg-navy-900/80 border border-white/40 text-white hover:bg-navy-900 hover:text-gold-500 font-bold rounded-sm shadow-xl hover:shadow-gold-500/20 transition-all transform hover:-translate-y-1 flex items-center justify-center space-x-3 backdrop-blur-md text-sm md:text-base tracking-wider uppercase"
            >
              <Search className="h-5 w-5" />
              <span>Buscar Imóvel Específico</span>
            </Link>
          </div>
        </div>

        {/* Featured Section */}
        {featuredProperties.length > 0 && (
          <div className="w-full max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200 mt-8">
             <div className="flex items-center justify-center gap-4 mb-10">
                <div className="h-[1px] w-16 bg-gold-500 shadow-sm opacity-90"></div>
                <h2 className="text-3xl md:text-4xl font-serif font-bold text-white tracking-wide drop-shadow-lg">Destaques Exclusivos</h2>
                <div className="h-[1px] w-16 bg-gold-500 shadow-sm opacity-90"></div>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 text-left px-2 md:px-0">
                {featuredProperties.map(prop => (
                   <div 
                      key={prop.id} 
                      onClick={() => navigate('/comprar', { state: { propertyId: prop.id } })}
                      className="bg-white rounded-lg overflow-hidden cursor-pointer hover:shadow-2xl hover:shadow-gold-500/20 transition-all duration-300 transform hover:-translate-y-2 group border border-white/10"
                   >
                      <div className="h-64 relative overflow-hidden">
                         <img 
                           src={prop.images[0]} 
                           alt={prop.condoName} 
                           className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                         />
                         
                         {/* Highlight Label */}
                         <div className="absolute top-3 right-3 bg-navy-900/90 text-gold-500 px-3 py-1 text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-sm backdrop-blur-sm">
                            Destaque
                         </div>

                         {/* Type Badge */}
                         <div className="absolute top-3 left-3 bg-white/95 text-navy-900 px-3 py-1 text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-sm">
                            {prop.type}
                         </div>

                         {/* Video Icon Link */}
                         {prop.videoUrl && (
                           <a 
                             href={prop.videoUrl} 
                             target="_blank" 
                             rel="noopener noreferrer"
                             className="absolute bottom-3 right-3 bg-red-600/90 text-white p-2 rounded-full hover:bg-red-600 hover:scale-110 transition-all shadow-md flex items-center justify-center z-20"
                             title="Ver vídeo do imóvel"
                             onClick={(e) => e.stopPropagation()}
                           >
                             <Youtube className="h-4 w-4 fill-current" />
                           </a>
                         )}

                         {/* Price Display on Featured Card */}
                         {prop.price && prop.price > 0 && (
                            <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-navy-900/90 to-transparent p-4 pt-16">
                               <p className="text-white font-bold text-2xl drop-shadow-md">
                                 {prop.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                               </p>
                            </div>
                         )}
                      </div>
                      <div className="p-6">
                         <h3 className="font-serif font-bold text-xl text-navy-900 truncate mb-2">{prop.condoName || 'Oportunidade Exclusiva'}</h3>
                         <div className="flex items-center text-slate-500 text-sm mb-5">
                            <MapPin className="h-4 w-4 mr-2 text-gold-500" />
                            <span className="truncate">{prop.region}</span>
                         </div>
                         <div className="flex justify-between border-t border-slate-100 pt-4 text-xs font-bold text-slate-600 uppercase tracking-wide">
                            <span className="flex items-center gap-2"><BedDouble className="h-4 w-4 text-gold-500"/> {prop.bedrooms} Quartos</span>
                            <span className="flex items-center gap-2"><Ruler className="h-4 w-4 text-gold-500"/> {prop.area} m²</span>
                         </div>
                      </div>
                   </div>
                ))}
             </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;
