"use client";
import React, { useEffect, useState } from "react";
import Script from "next/script";
import Draggable from "react-draggable"; // npm install react-draggable
import { MessageCircle } from "lucide-react";

type TawkApi = {
    hideWidget?: () => void;
    showWidget?: () => void;
    maximize?: () => void;
    getStatus?: () => string;
};

const TAWK_READY_EVENT = "vault:tawk-ready";
const TAWK_UNREAD_EVENT = "vault:tawk-unread";

export default function DraggableChatWidget() {
    const [isLoaded, setIsLoaded] = useState(false);
    const [unread, setUnread] = useState(0);
    const nodeRef = React.useRef(null);
    const dragStart = React.useRef<{ x: number; y: number } | null>(null);

    useEffect(() => {
        const onReady = () => setIsLoaded(true);
        const onUnread = (e: Event) => setUnread(Number((e as CustomEvent).detail) || 0);
        window.addEventListener(TAWK_READY_EVENT, onReady);
        window.addEventListener(TAWK_UNREAD_EVENT, onUnread);
        // Already loaded before this component mounted.
        const api = (window as unknown as { Tawk_API?: TawkApi }).Tawk_API;
        if (api?.getStatus) setIsLoaded(true);
        return () => {
            window.removeEventListener(TAWK_READY_EVENT, onReady);
            window.removeEventListener(TAWK_UNREAD_EVENT, onUnread);
        };
    }, []);

    const openChat = () => {
        const api = (window as unknown as { Tawk_API?: TawkApi }).Tawk_API;
        api?.showWidget?.();
        api?.maximize?.();
    };

    return (
        <>
            {/* The handlers are registered in the snippet itself, before Tawk
                loads. onBeforeLoad hides the default bubble before Tawk draws
                it (onLoad only fires seconds later, after it's already
                visible), and it's hidden again whenever the chat is
                minimised. Our own launcher below replaces it and carries
                Tawk's unread count. */}
            <Script
                id="tawk-to-script"
                strategy="lazyOnload"
                dangerouslySetInnerHTML={{
                    __html: `
            var Tawk_API=Tawk_API||{}, Tawk_LoadStart=new Date();
            Tawk_API.onBeforeLoad=function(){ Tawk_API.hideWidget(); };
            Tawk_API.onUnreadCountChanged=function(count){
              window.dispatchEvent(new CustomEvent('${TAWK_UNREAD_EVENT}', { detail: count }));
            };
            Tawk_API.onLoad=function(){
              Tawk_API.hideWidget();
              window.dispatchEvent(new Event('${TAWK_READY_EVENT}'));
            };
            Tawk_API.onChatMinimized=function(){ Tawk_API.hideWidget(); };
            (function(){
              var s1=document.createElement("script"),s0=document.getElementsByTagName("script")[0];
              s1.async=true;
              s1.src='https://embed.tawk.to/6ad8daee53bc38345a484f3d/1k5fhed43';
              s1.charset='UTF-8';
              s1.setAttribute('crossorigin','*');
              s0.parentNode.insertBefore(s1,s0);
            })();
          `,
                }}
            />

            {/* Custom Draggable Launcher. Hidden while a dialog, drawer or menu is
                open (Radix sets data-scroll-locked on <body>), so it never covers
                their buttons on small screens. */}
            {isLoaded && (
                // react-draggable cancels touchstart (so the page doesn't scroll
                // while dragging), which also swallows the tap's click on
                // phones. So a press that barely moved counts as a tap here;
                // onClick below only handles keyboard activation.
                <Draggable
                    nodeRef={nodeRef}
                    onStart={(_, d) => {
                        dragStart.current = { x: d.x, y: d.y };
                    }}
                    onStop={(_, d) => {
                        const start = dragStart.current;
                        if (start && Math.abs(d.x - start.x) < 6 && Math.abs(d.y - start.y) < 6) openChat();
                    }}
                >
                    <div
                        ref={nodeRef}
                        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[9999] cursor-move [body[data-scroll-locked]_&]:hidden shadow-xl rounded-full transition-transform hover:scale-105 active:scale-95"
                        style={{ touchAction: 'none' }} // Prevent scrolling while dragging on touch devices
                    >
                        <button
                            type="button"
                            aria-label="Chat with Vault support"
                            onClick={(e) => {
                                // detail === 0: Enter/Space, not a pointer.
                                if (e.detail === 0) openChat();
                            }}
                            className="relative w-12 h-12 sm:w-16 sm:h-16 bg-blue-600 rounded-full flex items-center justify-center text-white hover:bg-blue-700 transition-colors"
                        >
                            <MessageCircle className="h-6 w-6 sm:h-8 sm:w-8" />
                            {unread > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-background">
                                    {unread > 9 ? "9+" : unread}
                                    <span className="sr-only"> unread messages</span>
                                </span>
                            )}
                        </button>
                    </div>
                </Draggable>
            )}
        </>
    );
}
