import { useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 text-center text-foreground">
      <div className="space-y-4">
        <h1 className="bg-gradient-to-r from-primary to-accent bg-clip-text text-8xl font-bold text-transparent">404</h1>
        <h2 className="font-serif text-3xl">Lost in the Ether</h2>
        <p className="max-w-md text-muted-foreground">
          The page you seek has vanished into the cosmic void. Let's guide you back to familiar realms.
        </p>
        <a href="/" className="inline-block rounded-md bg-primary px-6 py-2 text-primary-foreground transition-transform hover:scale-105">
          Return to Home
        </a>
      </div>
    </div>
  );
};

export default NotFound;
