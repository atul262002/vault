"use client";
import { createContext, useContext, useEffect, useState } from "react";
import axios from "axios"
import { useAuth } from "@clerk/nextjs";

interface UserContextType {
    verified: boolean;
    updateVerification: (verified: boolean) => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

const UserContextProvider = ({ children }: { children: React.ReactNode }) => {
    const [verified, setVerified] = useState<boolean>(false);
    const { isLoaded, isSignedIn } = useAuth();

    useEffect(()=>{
        // Signed-out visitors (landing page) have no verification status to fetch.
        if (!isLoaded) return;
        if (!isSignedIn) {
            setVerified(false);
            return;
        }
        async function getVerifiedStatus(){
            try {
                const response = await axios.get("/api/user/get-verification")
                if(response.status === 200){
                    setVerified(response.data.result)
                }
            } catch (error) {
                console.log(error)
            }
        }
        getVerifiedStatus()
    }, [isLoaded, isSignedIn])

    const updateVerification = (status: boolean) => {
        setVerified(status);
    };

    return (
        <UserContext.Provider value={{ verified, updateVerification }}>
            {children}
        </UserContext.Provider>
    );
};

const useUserContext = () => {
    const context = useContext(UserContext);
    if (!context) {
        throw new Error("useUserContext must be used within a UserContextProvider");
    }
    return context;
};

export { UserContextProvider, useUserContext };
