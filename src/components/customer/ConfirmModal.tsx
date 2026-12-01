"use client";

interface CartItem {
    id: number;
    name: string;
    price: number;
    quantity?: number;
    customization?: string | null;
    cartKey?: string;
}

interface ConfirmModalProps {
    show: boolean;
    cart: CartItem[];
    total: number;
    onCancel: () => void;
    onConfirm: () => void;
}

export default function ConfirmModal({
    show,
    cart,
    total,
    onCancel,
    onConfirm,
}: ConfirmModalProps) {
    if (!show) return null;

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
            <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl max-h-[85vh] overflow-y-auto">
                <h2 className="text-xl font-bold mb-4 text-black">
                    Confirm Order
                </h2>

                <div className="space-y-3 mb-4">
                    {cart.map((item) => (
                        <div
                            key={item.cartKey || item.id}
                            className="flex justify-between gap-3"
                        >
                            <div className="min-w-0">
                                <p className="text-black">
                                    {item.quantity || 1}x {item.name}
                                </p>

                                {item.customization && (
                                    <p className="text-sm text-blue-600">
                                        {item.customization}
                                    </p>
                                )}
                            </div>

                            <span className="shrink-0 text-black">
                                RM{" "}
                                {(
                                    Number(item.price) *
                                    (item.quantity || 1)
                                ).toFixed(2)}
                            </span>
                        </div>
                    ))}
                </div>

                <div className="font-bold text-lg mb-4 text-black">
                    Total: RM {total.toFixed(2)}
                </div>

                <div className="flex gap-3">
                    <button
                        onClick={onCancel}
                        className="flex-1 bg-gray-500 text-white py-2 rounded"
                    >
                        Cancel
                    </button>

                    <button
                        onClick={onConfirm}
                        className="flex-1 bg-green-600 text-white py-2 rounded"
                    >
                        Confirm
                    </button>
                </div>
            </div>
        </div>
    );
}