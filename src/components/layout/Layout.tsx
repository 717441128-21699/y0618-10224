import { useState } from "react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}

export default function Layout({ children, title, subtitle }: LayoutProps) {
  const [activeItem, setActiveItem] = useState("/");

  const handleItemClick = (href: string) => {
    setActiveItem(href);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950">
      <Sidebar activeItem={activeItem} onItemClick={handleItemClick} />

      <div className="flex flex-col flex-1 overflow-hidden">
        <Header title={title} subtitle={subtitle} />

        <main className="flex-1 overflow-auto p-6 bg-slate-950">
          <div className="grain-overlay min-h-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
