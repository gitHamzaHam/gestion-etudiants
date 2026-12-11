import { useContext } from "react";
import { AuthContext, type AuthContextValue } from "../context/authStorage";

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error(
      "useAuth doit être utilisé à l'intérieur d'un <AuthProvider>.",
    );
  }
  return context;
}
