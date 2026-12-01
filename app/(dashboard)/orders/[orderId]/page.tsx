"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useParams } from "next/navigation";
import axios from "axios";
import { format } from "date-fns";
import { Loader2, AlertTriangle, CheckCircle, Upload, Clock, TimerOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const normalizeStatus = (status: string) => {
    const legacyStatusMap: Record<string, string> = {
        WAITING_FOR_TRANSFER: "FUNDS_HELD",
        TRANSFER_INITIATED: "TRANSFER_IN_PROGRESS",
        EVIDENCE_UPLOADED: "AWAITING_CONFIRMATION",
        COMPLETED: "COMPLETE",
        PENDING: "PAYMENT_PENDING",
    };

    return legacyStatusMap[status] ?? status;
};

// Define User Interface matching Prisma User
interface User {
    id: string;
    name: string | null;
    email: string | null;
}

// Define Product Interface
interface Product {
    id: string;
    name: string;
    sellerId: string;
    seller: User;
}

// Define Order Item Interface
interface OrderItem {
    id: string;
    price: number;
    product: Product;
}

// Define Order Interface
interface Order {
    id: string;
    status: string;
    totalAmount: number;
    platformFeeBuyer: number;
    platformFeeSeller: number;
    ticketPartner: string | null;
    transferDetails: string | null;
    receiverName: string | null;
    receiverPhone: string | null;
    transferStartedAt: string | null;
    evidenceUploadedAt: string | null;
    evidenceUrl: string | null;
    buyerConfirmedAt: string | null;
    buyerId: string;
    buyer: User;
    orderItems: OrderItem[];
    createdAt: string;
}

export default function OrderDetailsPage() {
    const { isLoaded } = useUser();
    const params = useParams();
    const [order, setOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [evidenceLink, setEvidenceLink] = useState("");
    const [timeLeft, setTimeLeft] = useState<string | null>(null);
    // DB user ID (UUID) — Clerk user.id is NOT the DB id
    const [dbUserId, setDbUserId] = useState<string | null>(null);

    useEffect(() => {
        const fetchDbUser = async () => {
            try {
                const res = await fetch("/api/user/get-user");
                if (res.ok) {
                    const data = await res.json();
                    setDbUserId(data.id);
                }
            } catch {
                console.error("Failed to fetch DB user id");
            }
        };
        fetchDbUser();
    }, []);

    useEffect(() => {
        const fetchOrder = async () => {
            try {
                const response = await axios.get(`/api/orders/${params.orderId}`);
                setOrder(response.data);
            } catch (error) {
                console.error("Error fetching order:", error);
                toast.error("Failed to load order details");
            } finally {
                setLoading(false);
            }
        };
        if (params.orderId) fetchOrder();
    }, [params.orderId]);

    // Timer Logic
    useEffect(() => {
        if (!order) return;

        const calculateTimeLeft = () => {
            const now = new Date().getTime();
            let targetTime: number | null = null;
            const currentStatus = normalizeStatus(order.status);

            // FUNDS_HELD: no countdown; the seller has no deadline to start the transfer.
            // TRANSFER_IN_PROGRESS: seller has 15 min to upload evidence from when they started
            if (currentStatus === "TRANSFER_IN_PROGRESS" && order.transferStartedAt) {
                targetTime = new Date(order.transferStartedAt).getTime() + 15 * 60000;
            // AWAITING_CONFIRMATION: buyer has 15 min to confirm
            } else if (currentStatus === "AWAITING_CONFIRMATION" && order.evidenceUploadedAt) {
                targetTime = new Date(order.evidenceUploadedAt).getTime() + 15 * 60000;
            } else {
                setTimeLeft(null);
                return;
            }

            if (targetTime) {
                const difference = targetTime - now;
                if (difference > 0) {
                    const minutes = Math.floor(difference / (1000 * 60));
                    const seconds = Math.floor((difference % (1000 * 60)) / 1000);
                    setTimeLeft(`${minutes}m ${seconds}s`);
                } else {
                    setTimeLeft("Expired");
                }
            }
        };

        const timer = setInterval(calculateTimeLeft, 1000);
        calculateTimeLeft();
        return () => clearInterval(timer);
    }, [order]);


    const handleInitiateTransfer = async () => {
        setActionLoading(true);
        try {
            const res = await axios.post(`/api/orders/${order?.id}/initiate-transfer`);
            setOrder(res.data);
            toast.success("Transfer initiated!");
        } catch (error) {
            toast.error("Failed to initiate transfer");
        } finally {
            setActionLoading(false);
        }
    };

    const handleUploadEvidence = async () => {
        if (!evidenceLink) {
            toast.error("Please provide an evidence URL");
            return;
        }
        setActionLoading(true);
        try {
            const res = await axios.post(`/api/orders/${order?.id}/upload-evidence`, { evidenceUrl: evidenceLink });
            setOrder(res.data);
            toast.success("Evidence uploaded!");
        } catch (error) {
            toast.error("Failed to upload evidence");
        } finally {
            setActionLoading(false);
        }
    };

    const handleConfirm = async () => {
        setActionLoading(true);
        try {
            const res = await axios.post(`/api/orders/${order?.id}/confirm`);
            setOrder(res.data);
            toast.success("Order confirmed and completed!");
        } catch (error) {
            toast.error("Failed to confirm order");
        } finally {
            setActionLoading(false);
        }
    };

    const handleDispute = async () => {
        setActionLoading(true);
        try {
            const res = await axios.post(`/api/orders/${order?.id}/dispute`);
            setOrder(res.data);
            toast.error("Order disputed. Support will contact you.");
        } catch (error) {
            toast.error("Failed to raise dispute");
        } finally {
            setActionLoading(false);
        }
    };

    const handleResolveTimeout = async () => {
        setActionLoading(true);
        try {
            const res = await axios.post(`/api/orders/${order?.id}/resolve-timeout`);
            setOrder(res.data);
            toast.success("Timeout resolved successfully");
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to resolve timeout");
        } finally {
            setActionLoading(false);
        }
    };

    const handleCancelOrder = async () => {
        const confirmed = window.confirm("Cancel this order before seller transfer starts and return the payment to the buyer?");
        if (!confirmed) return;

        setActionLoading(true);
        try {
            const res = await axios.post(`/api/orders/${order?.id}/cancel`);
            setOrder(res.data);
            toast.success(res.data?.status === "REFUNDED" ? "Order cancelled and refund started." : "Order cancelled.");
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to cancel order");
        } finally {
            setActionLoading(false);
        }
    };

    if (loading || !isLoaded) return <div className="flex justify-center items-center h-screen"><Loader2 className="animate-spin" /></div>;
    if (!order) return <div className="text-center p-10">Order not found or unauthorized</div>;

    const currentStatus = normalizeStatus(order.status);
    // Use DB user ID (UUID) for comparison — Clerk user.id is NOT the DB id
    const isBuyer = dbUserId !== null && dbUserId === order.buyerId;
    const isSeller = dbUserId !== null && dbUserId === order.orderItems[0]?.product.sellerId;

    return (
        <div className="max-w-4xl mx-auto px-3 py-4 sm:p-6 space-y-6">
            <Card>
                <CardHeader className="px-4 sm:px-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
                        <div>
                            <CardTitle className="text-xl sm:text-2xl font-bold break-all">Order #{order.id.slice(0, 8)}</CardTitle>
                            <CardDescription>Created on {format(new Date(order.createdAt), "PPP")}</CardDescription>
                        </div>
                        <div className={`self-start sm:self-auto px-3 py-1.5 sm:px-4 sm:py-2 rounded-full font-semibold text-xs sm:text-sm ${currentStatus === 'COMPLETE' ? 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300' :
                            currentStatus === 'DISPUTED' ? 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300' :
                                'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300'
                            }`}>
                            {currentStatus === "CANCELLED" ? "CANCELLED" : currentStatus.replace(/_/g, " ")}
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6 px-4 sm:px-6">

                    {/* Steps Visualizer could go here */}

                    {/* PRODUCT DETAILS */}
                    <div className="border p-4 rounded-lg bg-card text-card-foreground">
                        <h3 className="font-semibold mb-2">Product Details</h3>
                        {order.orderItems.map((item) => (
                            <div key={item.id} className="flex justify-between items-center">
                                <span>{item.product.name}</span>
                                <span className="font-bold">₹{item.price}</span>
                            </div>
                        ))}
                        <div className="flex justify-between items-center mt-2 text-sm text-muted-foreground">
                            <span>Platform Fee ({isBuyer ? 'Buyer' : 'Seller'})</span>
                            <span>₹{isBuyer ? order.platformFeeBuyer : order.platformFeeSeller}</span>
                        </div>
                        <div className="flex justify-between items-center mt-2 pt-2 border-t font-bold">
                            <span>Total {isBuyer ? 'Paid' : 'Payout'}</span>
                            <span>₹{isBuyer ? order.totalAmount : (order.orderItems[0].price - order.platformFeeSeller)}</span>
                        </div>
                        {/* Note about fees */}
                        <div className="mt-2 text-xs text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 p-2 rounded">
                            <strong>Note:</strong> Platform fees are 5% for the buyer and 2.5% for the seller.
                        </div>
                    </div>

                    {/* RECEIVER / TRANSFER DETAILS — highlighted for seller */}
                    {(order.receiverName || order.receiverPhone || order.ticketPartner) && (
                        <div className="border-2 border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950 p-4 rounded-lg">
                            <h3 className="font-bold text-indigo-900 dark:text-indigo-200 mb-3 text-sm uppercase tracking-wide">📋 Transfer To</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {order.receiverName && (
                                    <div className="bg-background rounded-lg border border-indigo-200 dark:border-indigo-800 px-4 py-3">
                                        <span className="text-xs text-indigo-500 font-medium block mb-1">Receiver Name</span>
                                        <span className="font-bold text-foreground text-base">{order.receiverName}</span>
                                    </div>
                                )}
                                {order.receiverPhone && (
                                    <div className="bg-background rounded-lg border border-indigo-200 dark:border-indigo-800 px-4 py-3">
                                        <span className="text-xs text-indigo-500 font-medium block mb-1">Phone / WhatsApp</span>
                                        <span className="font-bold text-foreground text-base">{order.receiverPhone}</span>
                                    </div>
                                )}
                                {order.ticketPartner && (
                                    <div className="bg-background rounded-lg border border-indigo-200 dark:border-indigo-800 px-4 py-3">
                                        <span className="text-xs text-indigo-500 font-medium block mb-1">Ticket Partner</span>
                                        <span className="font-bold text-foreground text-base">{order.ticketPartner}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}


                    {/* ACTION AREA */}
                    <div className="mt-6">

                        {/* SELLER ACTIONS */}
                        {isSeller && (
                            <>
                                {(currentStatus === "FUNDS_HELD" || currentStatus === "TRANSFER_PENDING") && (
                                    <div className="space-y-4">
                                        <Alert className="bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800">
                                            <AlertTriangle className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                            <AlertTitle>Action Required: Initiate Transfer</AlertTitle>
                                            <AlertDescription>
                                                Please transfer the tickets to the buyer using the details above. You must record a video of the transfer process as evidence.
                                            </AlertDescription>
                                        </Alert>
                                        <Button onClick={handleInitiateTransfer} disabled={actionLoading} className="w-full">
                                            {actionLoading ? <Loader2 className="animate-spin mr-2" /> : null}
                                            Initiate Transfer Process
                                        </Button>
                                    </div>
                                )}

                                {currentStatus === "TRANSFER_IN_PROGRESS" && (
                                    <div className="space-y-4">
                                        <div className="bg-yellow-50 dark:bg-yellow-950/40 border border-yellow-200 dark:border-yellow-800 p-4 rounded-lg text-center">
                                            <div className="flex justify-center items-center gap-2 text-yellow-800 dark:text-yellow-300 mb-2">
                                                <Clock className="w-5 h-5" />
                                                <span className="font-bold">Time Remaining: {timeLeft}</span>
                                            </div>
                                            <p className="text-sm text-yellow-700 dark:text-yellow-300">Please complete the transfer and upload evidence before the timer expires (15 mins) to avoid cancellation.</p>
                                        </div>

                                        <div className="space-y-2">
                                            <Label>Evidence URL (Video/Screenshot)</Label>
                                            <Input
                                                placeholder="Paste link to evidence (e.g., Google Drive, Dropbox)"
                                                value={evidenceLink}
                                                onChange={(e) => setEvidenceLink(e.target.value)}
                                            />
                                            <p className="text-xs text-muted-foreground">Please ensure the link is publicly accessible.</p>
                                        </div>

                                        <Button onClick={handleUploadEvidence} disabled={actionLoading} className="w-full">
                                            {actionLoading ? <Loader2 className="animate-spin mr-2" /> : <Upload className="mr-2 h-4 w-4" />}
                                            Submit Evidence
                                        </Button>
                                    </div>
                                )}

                                {currentStatus === "AWAITING_CONFIRMATION" && (
                                    <Alert className="bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800">
                                        <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                        <AlertTitle>Waiting for Buyer Confirmation</AlertTitle>
                                        <AlertDescription>
                                            You have uploaded evidence. The buyer has 15 minutes to confirm receipt. Funds will be released upon confirmation.
                                            {timeLeft && timeLeft !== "Expired" && <div className="mt-2 font-mono font-bold">Auto-approval in: {timeLeft}</div>}
                                            {timeLeft === "Expired" && (
                                                <div className="mt-4">
                                                    <p className="text-red-600 dark:text-red-400 font-bold mb-2">Time Expired!</p>
                                                    <Button onClick={handleResolveTimeout} disabled={actionLoading} className="bg-green-600 hover:bg-green-700 w-full">
                                                        {actionLoading ? <Loader2 className="animate-spin mr-2" /> : <TimerOff className="mr-2 h-4 w-4" />}
                                                        Claim Earnings (Buyer Timeout)
                                                    </Button>
                                                </div>
                                            )}
                                        </AlertDescription>
                                    </Alert>
                                )}
                            </>
                        )}

                        {/* BUYER ACTIONS */}
                        {isBuyer && (
                            <>
                                {(currentStatus === "FUNDS_HELD" || currentStatus === "TRANSFER_PENDING") && (
                                    <div className="space-y-4">
                                        <Alert>
                                            <Clock className="h-4 w-4" />
                                            <AlertTitle>Waiting for Seller</AlertTitle>
                                            <AlertDescription>
                                                The seller has been notified to initiate the ticket transfer.
                                            </AlertDescription>
                                        </Alert>
                                        <Button onClick={handleCancelOrder} disabled={actionLoading} variant="outline" className="w-full border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40">
                                            {actionLoading ? <Loader2 className="animate-spin mr-2" /> : <TimerOff className="mr-2 h-4 w-4" />}
                                            Cancel order and initiate refund
                                        </Button>
                                    </div>
                                )}

                                {currentStatus === "TRANSFER_IN_PROGRESS" && (
                                    <Alert className="bg-yellow-50 dark:bg-yellow-950/40 border-yellow-200 dark:border-yellow-800">
                                        <Clock className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                                        <AlertTitle>Transfer in Progress</AlertTitle>
                                        <AlertDescription>
                                            The seller has started the transfer process. They have 60 minutes to complete it and upload evidence.
                                            {timeLeft && timeLeft !== "Expired" && <div className="mt-2 font-mono font-bold">Time remaining: {timeLeft}</div>}
                                            {timeLeft === "Expired" && (
                                                <div className="mt-4">
                                                    <p className="text-red-600 dark:text-red-400 font-bold mb-2">Transfer Time Expired!</p>
                                                    <Button onClick={handleResolveTimeout} disabled={actionLoading} variant="destructive" className="w-full">
                                                        {actionLoading ? <Loader2 className="animate-spin mr-2" /> : <TimerOff className="mr-2 h-4 w-4" />}
                                                        Claim Refund (Seller Timeout)
                                                    </Button>
                                                </div>
                                            )}
                                        </AlertDescription>
                                    </Alert>
                                )}

                                {currentStatus === "AWAITING_CONFIRMATION" && (
                                    <div className="space-y-4">
                                        <Alert className="bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-800">
                                            <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                                            <AlertTitle>Evidence Uploaded</AlertTitle>
                                            <AlertDescription>
                                                The seller has uploaded proof of transfer. Please review it and confirm receipt of tickets.
                                            </AlertDescription>
                                        </Alert>

                                        {order.evidenceUrl && (
                                            <div className="p-4 border rounded bg-secondary text-center">
                                                <a href={order.evidenceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 underline font-medium">
                                                    View Evidence
                                                </a>
                                            </div>
                                        )}

                                        {/* Stacked on phones so neither label is cut off; the confirm action comes first there. */}
                                        <div className="flex flex-col-reverse gap-3 sm:grid sm:grid-cols-2 sm:gap-4">
                                            <Button variant="outline" onClick={handleDispute} disabled={actionLoading} className="border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700 dark:hover:text-red-300">
                                                {actionLoading ? <Loader2 className="animate-spin mr-2" /> : <AlertTriangle className="mr-2 h-4 w-4" />}
                                                No, I didn't receive it
                                            </Button>
                                            <Button onClick={handleConfirm} disabled={actionLoading} className="bg-green-600 hover:bg-green-700">
                                                {actionLoading ? <Loader2 className="animate-spin mr-2" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                                                Yes, Tickets Received
                                            </Button>
                                        </div>
                                        <div className="text-center text-xs text-muted-foreground">
                                            <Clock className="inline w-3 h-3 mr-1" />
                                            Auto-confirmation in: {timeLeft}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}

                        {/* COMMON COMPLETED/DISPUTED STATES */}
                        {currentStatus === "COMPLETE" && (
                            <Alert className="bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-800">
                                <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                                <AlertTitle>Order Completed</AlertTitle>
                                <AlertDescription>
                                    The transaction has been successfully completed. Funds have been released to the seller.
                                </AlertDescription>
                            </Alert>
                        )}

                        {currentStatus === "DISPUTED" && (
                            <Alert className="bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800">
                                <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                                <AlertTitle>Order Disputed</AlertTitle>
                                <AlertDescription>
                                    A dispute has been raised for this order. Our support team will review the evidence and contact you shortly.
                                </AlertDescription>
                            </Alert>
                        )}

                        {["CANCELLED", "SELLER_TIMEOUT", "EVIDENCE_TIMEOUT"].includes(currentStatus) && (
                            <Alert className="bg-secondary border-border">
                                <TimerOff className="h-4 w-4 text-muted-foreground" />
                                <AlertTitle>{currentStatus.replace(/_/g, " ")}</AlertTitle>
                                <AlertDescription>
                                    This order has been cancelled due to timeout or mutual agreement. Funds have been refunded to the buyer.
                                </AlertDescription>
                            </Alert>
                        )}

                        {currentStatus === "REFUNDED" && (
                            <Alert className="bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-800">
                                <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                                <AlertTitle>Refund Initiated</AlertTitle>
                                <AlertDescription>
                                    This order was cancelled before transfer started and the refund flow has been initiated for the buyer.
                                </AlertDescription>
                            </Alert>
                        )}

                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
