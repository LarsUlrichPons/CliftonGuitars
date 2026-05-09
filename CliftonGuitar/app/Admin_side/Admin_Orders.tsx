import { Feather } from "@expo/vector-icons";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";
// 1. IMPORT SIDEBAR
import AdminSidebar from "../../components/AdminSidebar";

// --- Type Definitions ---
type Order = {
  id: number;
  user_id: string;
  status: string | null;
  total_amount: number;
  payment_method: string | null;
  payment_proof_url: string | null;
  payment_ref_no: string | null;
  payment_phone_no: string | null;
  cancellation_status: string | null;
  cancellation_reason: string | null;
  cancellation_proof_url: string | null;
  created_at: string | null;
  updated_at: string | null;
  customers: {
    first_name: string | null;
    last_name: string | null;
  } | null;
  order_items: {
    quantity: number | null;
    products: {
      product_name: string | null;
      image_url: string | null;
    } | null;
  }[];
  shipments: {
    courier: string | null;
    tracking_number: string | null;
    estimated_delivery_date: string | null;
    status: string | null;
    actual_delivery_date: string | null;
  }[];
  refunds: {
    refund_amount: number;
    refund_reason: string | null;
    refund_date: string;
    refund_proof_url: string | null;
  }[];
};

const TABS = [
  "All",
  "To Pay",
  "To Ship",
  "To Receive",
  "Completed",
  "Return/Refunded",
  "Cancelled",
];

const COURIERS = [
  "J&T Express",
  "LBC",
  "Ninja Van",
  "2GO",
  "GoGo Xpress",
  "Flash Express",
  "Grab Express",
  "Lalamove",
];

const SEARCH_FILTERS = ["All", "Order ID", "Customer", "Item", "Payment"];

export default function Admin_Orders() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024; // Matched with Customers breakpoint

  // --- Sidebar State ---
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const showSidebar = isDesktop || isSidebarOpen;
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("All");
  const [processingId, setProcessingId] = useState<number | null>(null);

  // Modal States
  const [viewImage, setViewImage] = useState<string | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [showRefundDetailsModal, setShowRefundDetailsModal] = useState(false);
  const [showShipmentModal, setShowShipmentModal] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedRefundInfo, setSelectedRefundInfo] = useState<{
    status: "Approved" | "Rejected";
    amount: number;
    reason: string | null;
    date: string;
    proofUrl: string | null;
  } | null>(null);

  const [isShipmentReadOnly, setIsShipmentReadOnly] = useState(false);
  const [expandedOrderIds, setExpandedOrderIds] = useState<number[]>([]);

  // Shipment Form
  const [courier, setcourier] = useState("");
  const [showCourierPicker, setShowCourierPicker] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [estimatedDate, setEstimatedDate] = useState("");

  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFilter, setSearchFilter] = useState("All");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  // --- Fetch User ---
  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setCurrentUser(user);
      }
    };
    fetchUser();
  }, []);

  // HELPER: Send Notification
  const notifyUser = async (
    userId: string,
    title: string,
    message: string,
    type: "update" | "system" | "sale" = "update",
  ) => {
    try {
      await supabase.from("notifications").insert({
        user_id: userId,
        type: type,
        title: title,
        message: message,
        is_read: false,
      });
    } catch (error) {
      console.error("Notification failed:", error);
    }
  };

  // Filter Logic
  const filteredOrders = orders.filter((order) => {
    const query = searchQuery.toLowerCase();
    // Search Logic
    const matchID = order.id.toString().includes(query);
    const matchCustomer =
      (order.customers?.first_name?.toLowerCase() || "").includes(query) ||
      (order.customers?.last_name?.toLowerCase() || "").includes(query);
    const matchPayment =
      order.payment_method?.toLowerCase().includes(query) ?? false;
    const matchItem = order.order_items.some((item) => {
      const product = Array.isArray(item.products)
        ? item.products[0]
        : item.products;
      return !!product?.product_name?.toLowerCase()?.includes(query);
    });

    let matchesSearch = false;
    if (searchFilter === "All")
      matchesSearch = matchID || matchCustomer || matchPayment || matchItem;
    else if (searchFilter === "Order ID") matchesSearch = matchID;
    else if (searchFilter === "Customer") matchesSearch = matchCustomer;
    else if (searchFilter === "Payment") matchesSearch = matchPayment;
    else if (searchFilter === "Item") matchesSearch = matchItem;

    if (!matchesSearch) return false;

    // Tab Filtering
    if (activeTab === "All") return true;

    if (order.cancellation_status === "Pending") {
      return activeTab === "Cancelled";
    }

    if (order.cancellation_status === "Processing") {
      return activeTab === "Return/Refunded";
    }

    return order.status === activeTab;
  });

  const fetchOrders = async () => {
    // Only set loading on initial fetch if empty to prevent flickering on updates
    if (orders.length === 0) setLoading(true);

    let query = supabase
      .from("orders")
      .select(
        `
                *,
                customers ( first_name, last_name ),
                order_items (
                    quantity,
                    products ( product_name, image_url )
                ),
                shipments ( courier, tracking_number, estimated_delivery_date, status, actual_delivery_date ),
                refunds ( refund_amount, refund_reason, refund_date, refund_proof_url ) 
            `,
      )
      .order("created_at", { ascending: false });

    // Filter Logic for Tabs in Query
    if (activeTab === "Cancelled") {
      query = query.or("status.eq.Cancelled,cancellation_status.eq.Pending");
    } else if (activeTab === "Return/Refunded") {
      query = query.or(
        "status.eq.Return/Refunded,cancellation_status.eq.Processing",
      );
    } else if (activeTab !== "All") {
      query = query.eq("status", activeTab as any);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching orders:", error);
      Alert.alert("Error", "Failed to load orders.");
    } else {
      setOrders((data as unknown as Order[]) || []);
    }
    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      fetchOrders();
    }, [activeTab]),
  );

  const updateStatus = async (orderId: number, newStatus: string) => {
    setProcessingId(orderId);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: newStatus as any })
        .eq("id", orderId);
      if (error) throw error;

      if (newStatus === "To Ship") {
        const order = orders.find((o) => o.id === orderId);
        if (order) {
          await notifyUser(
            order.user_id,
            "Payment Confirmed ✅",
            `Your payment for Order #${order.id} has been verified. We are now preparing your item.`,
          );
        }
      }

      fetchOrders();
      if (Platform.OS !== "web")
        Alert.alert("Success", `Order marked as ${newStatus}`);
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleShipOrder = (order: Order, readOnly: boolean = false) => {
    setSelectedOrder(order);
    setIsShipmentReadOnly(readOnly);
    setcourier(order.shipments?.[0]?.courier || "");
    setTrackingNumber(order.shipments?.[0]?.tracking_number || "");
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 3);
    setEstimatedDate(
      order.shipments?.[0]?.estimated_delivery_date ||
        defaultDate.toISOString().split("T")[0],
    );
    setShowShipmentModal(true);
  };

  const saveShipment = async () => {
    if (!selectedOrder || isShipmentReadOnly) return;
    setProcessingId(selectedOrder.id);
    try {
      const { data: existing } = await supabase
        .from("shipments")
        .select("id")
        .eq("order_id", selectedOrder.id)
        .maybeSingle();
      const shipmentData = {
        order_id: selectedOrder.id,
        courier,
        tracking_number: trackingNumber,
        estimated_delivery_date: estimatedDate,
        status: "In Transit" as any,
      };
      if (existing)
        await supabase
          .from("shipments")
          .update(shipmentData)
          .eq("order_id", selectedOrder.id);
      else await supabase.from("shipments").insert(shipmentData);

      if (selectedOrder.status === "To Ship") {
        await supabase
          .from("orders")
          .update({ status: "To Receive" as any })
          .eq("id", selectedOrder.id);
        await notifyUser(
          selectedOrder.user_id,
          "Order Shipped 🚚",
          `Your Order #${selectedOrder.id} is on the way! Courier: ${courier}, Tracking: ${trackingNumber}.`,
        );
      }

      setShowShipmentModal(false);
      fetchOrders();
      Alert.alert("Success", "Shipment details updated.");
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeliverOrder = async (orderId: number, userId: string) => {
    setProcessingId(orderId);
    try {
      await supabase
        .from("shipments")
        .update({
          status: "Delivered" as any,
          actual_delivery_date: new Date().toISOString(),
        })
        .eq("order_id", orderId);

      await notifyUser(
        userId,
        "Package Delivered 📦",
        `Your Order #${orderId} has been delivered! Please confirm receipt in the app to complete your order.`,
      );

      fetchOrders();
      Alert.alert(
        "Success",
        "Order marked as delivered. Waiting for customer confirmation.",
      );
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleCompleteOrder = async (orderId: number, userId: string) => {
    setProcessingId(orderId);
    try {
      await supabase
        .from("shipments")
        .update({
          status: "Delivered" as any,
          actual_delivery_date: new Date().toISOString(),
        })
        .eq("order_id", orderId);
      const { error } = await supabase
        .from("orders")
        .update({ status: "Completed" as any })
        .eq("id", orderId);
      if (error) throw error;
      await notifyUser(
        userId,
        "Order Completed 🎉",
        `Order #${orderId} has been marked as completed by admin.`,
      );
      fetchOrders();
      Alert.alert("Success", "Order completed.");
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const openRefundModal = (order: Order) => {
    setSelectedOrder(order);
    setShowRefundModal(true);
  };

  const openRefundDetails = (order: Order) => {
    const refundRecord =
      order.refunds && order.refunds.length > 0 ? order.refunds[0] : null;
    const isApproved = order.cancellation_status === "Approved";

    if (isApproved && refundRecord) {
      setSelectedRefundInfo({
        status: "Approved",
        amount: refundRecord.refund_amount,
        reason: refundRecord.refund_reason,
        date: refundRecord.refund_date,
        proofUrl: refundRecord.refund_proof_url,
      });
    } else {
      setSelectedRefundInfo({
        status:
          order.cancellation_status === "Approved" ? "Approved" : "Rejected",
        amount: order.total_amount,
        reason: order.cancellation_reason,
        date: order.updated_at || order.created_at || new Date().toISOString(),
        proofUrl: order.cancellation_proof_url,
      });
    }
    setShowRefundDetailsModal(true);
  };

  const restoreProductQuantities = async (orderId: number) => {
    try {
      const { data: orderItems, error: itemsError } = await supabase
        .from("order_items")
        .select("product_id, quantity")
        .eq("order_id", orderId);
      if (itemsError) throw itemsError;

      if (orderItems && orderItems.length > 0) {
        for (const item of orderItems) {
          if (item.product_id && item.quantity) {
            const { data: inventory, error: inventoryError } = await supabase
              .from("inventory")
              .select("inventory_id, stock_quantity")
              .eq("product_id", item.product_id)
              .single();
            if (inventoryError) continue;

            if (inventory) {
              const newQuantity =
                (inventory.stock_quantity || 0) + item.quantity;
              await supabase
                .from("inventory")
                .update({
                  stock_quantity: newQuantity,
                  last_update: new Date().toISOString(),
                })
                .eq("inventory_id", inventory.inventory_id);
            }
          }
        }
      }
    } catch (error) {
      console.error("Error restoring product quantities:", error);
      throw error;
    }
  };

  const handleReviewRequest = async (
    order: Order,
    decision: "Approved" | "Rejected",
    type: "Cancel" | "Return",
  ) => {
    setProcessingId(order.id);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin not logged in");

      const updatePayload: any = { cancellation_status: decision };

      if (decision === "Approved") {
        updatePayload.status =
          type === "Cancel" ? "Cancelled" : "Return/Refunded";
        if (type === "Cancel") {
          await restoreProductQuantities(order.id);
        }

        const { error: refundError } = await supabase.from("refunds").insert({
          order_id: order.id,
          processed_by_employee_id: user.id,
          refund_amount: order.total_amount,
          refund_reason: order.cancellation_reason || "Request Approved",
          refund_proof_url: order.cancellation_proof_url,
        });
        if (refundError) throw refundError;
        await notifyUser(
          order.user_id,
          `${type} Approved ✅`,
          `Your request for Order #${order.id} has been approved.`,
        );
      } else {
        updatePayload.cancellation_status = "Rejected";
        await notifyUser(
          order.user_id,
          `${type} Update ❌`,
          `Your request for Order #${order.id} was not approved.`,
        );
      }

      const { error } = await supabase
        .from("orders")
        .update(updatePayload)
        .eq("id", order.id);
      if (error) throw error;

      setShowRefundModal(false);
      fetchOrders();
      Alert.alert("Success", `Request ${decision}`);
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const toggleExpand = (orderId: number) => {
    if (expandedOrderIds.includes(orderId))
      setExpandedOrderIds((prev) => prev.filter((id) => id !== orderId));
    else setExpandedOrderIds((prev) => [...prev, orderId]);
  };

  const openPaymentModal = (order: Order) => {
    setSelectedOrder(order);
    setShowPaymentModal(true);
  };

  const getStatusColor = (status: string | null) => {
    switch (status) {
      case "To Pay":
        return "bg-gray-100 text-gray-600";
      case "To Ship":
        return "bg-blue-100 text-blue-600";
      case "To Receive":
        return "bg-orange-100 text-orange-600";
      case "Completed":
        return "bg-green-100 text-green-600";
      case "Cancelled":
        return "bg-red-100 text-red-600";
      case "Return/Refunded":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  const getProductInfo = (item: any) => {
    const raw = item?.products;
    return Array.isArray(raw) ? raw[0] : raw;
  };

  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      {/* 2. INSERT SIDEBAR COMPONENT HERE */}
      <AdminSidebar
        activeTab="orders"
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentUser={currentUser}
      />

      {/* ================= MAIN CONTENT ================= */}
      <View className="flex-1 h-full relative">
        {/* Dropdown Overlay for Search Filter */}
        {showFilterDropdown && (
          <TouchableWithoutFeedback
            onPress={() => setShowFilterDropdown(false)}
          >
            <View className="absolute top-0 left-0 right-0 bottom-0 z-40" />
          </TouchableWithoutFeedback>
        )}

        {/* Header Bar */}
        <View className="bg-white px-6 py-4 border-b border-gray-200 flex-row justify-between items-center z-50 shadow-sm">
          <View className="flex-row items-center gap-4">
            {!isDesktop && (
              <TouchableOpacity onPress={() => setIsSidebarOpen(true)}>
                <Feather name="menu" size={24} color="#374151" />
              </TouchableOpacity>
            )}
            <Text className="text-2xl font-bold text-gray-900">
              Client Orders
            </Text>
          </View>

          {/* SEARCH & FILTER BAR */}
          <View className="hidden md:flex flex-row items-center gap-2">
            <View className="bg-gray-100 px-4 py-2 rounded-full flex-row items-center border border-gray-200 w-full max-w-md relative">
              <TouchableOpacity
                onPress={() => setShowFilterDropdown(!showFilterDropdown)}
                className="flex-row items-center border-r border-gray-300 pr-3 mr-3"
              >
                <Text className="text-sm font-medium text-gray-700 mr-1">
                  {searchFilter}
                </Text>
                <Feather name="chevron-down" size={16} color="#666" />
              </TouchableOpacity>

              <TextInput
                placeholder={`Search ${searchFilter}`}
                value={searchQuery}
                onChangeText={setSearchQuery}
                className="flex-1 text-sm text-gray-700 min-w-[150px]"
                style={
                  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}
                }
                placeholderTextColor="#9CA3AF"
              />
              <Feather name="search" size={18} color="#9CA3AF" />

              {/* DROPDOWN MENU */}
              {showFilterDropdown && (
                <View className="absolute top-12 left-0 bg-white border border-gray-200 rounded-lg shadow-xl w-40 overflow-hidden z-50">
                  {SEARCH_FILTERS.map((option) => (
                    <TouchableOpacity
                      key={option}
                      onPress={() => {
                        setSearchFilter(option);
                        setShowFilterDropdown(false);
                      }}
                      className={`px-4 py-3 border-b border-gray-50 ${searchFilter === option ? "bg-blue-50" : "hover:bg-gray-50"}`}
                    >
                      <Text
                        className={`text-sm ${searchFilter === option ? "text-blue-600 font-bold" : "text-gray-700"}`}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
            <View className="bg-gray-100 px-3 py-1 rounded-full">
              <Text className="text-xs font-bold text-gray-600">
                {filteredOrders.length}
              </Text>
            </View>
          </View>
        </View>

        {/* Mobile Search Bar (Only shows below header on small screens) */}
        {!isDesktop && (
          <View className="bg-white px-4 pb-4 border-b border-gray-200 z-30">
            <View className="bg-gray-100 px-4 py-2 rounded-full flex-row items-center border border-gray-200 relative z-30">
              <TouchableOpacity
                onPress={() => setShowFilterDropdown(!showFilterDropdown)}
                className="flex-row items-center border-r border-gray-300 pr-3 mr-3"
              >
                <Text className="text-sm font-medium text-gray-700 mr-1">
                  {searchFilter}
                </Text>
                <Feather name="chevron-down" size={16} color="#666" />
              </TouchableOpacity>
              <TextInput
                placeholder={`Search...`}
                value={searchQuery}
                onChangeText={setSearchQuery}
                className="flex-1 text-sm text-gray-700"
                placeholderTextColor="#9CA3AF"
              />
              {/* Mobile Dropdown */}
              {showFilterDropdown && (
                <View className="absolute top-12 left-0 bg-white border border-gray-200 rounded-lg shadow-xl w-40 overflow-hidden z-50">
                  {SEARCH_FILTERS.map((option) => (
                    <TouchableOpacity
                      key={option}
                      onPress={() => {
                        setSearchFilter(option);
                        setShowFilterDropdown(false);
                      }}
                      className={`px-4 py-3 border-b border-gray-50 ${searchFilter === option ? "bg-blue-50" : "hover:bg-gray-50"}`}
                    >
                      <Text
                        className={`text-sm ${searchFilter === option ? "text-blue-600 font-bold" : "text-gray-700"}`}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

        {/* Tabs */}
        <View className="bg-white border-b border-gray-200 z-20">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="px-4 py-2"
          >
            {TABS.map((tab) => (
              <TouchableOpacity
                key={tab}
                onPress={() => setActiveTab(tab)}
                className={`mr-2 px-4 py-2 rounded-full border ${activeTab === tab ? "bg-blue-50 border-blue-200" : "bg-white border-gray-200"}`}
              >
                <Text
                  className={`text-sm font-bold ${activeTab === tab ? "text-blue-600" : "text-gray-500"}`}
                >
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Orders List */}
        <ScrollView
          className="flex-1 p-6"
          contentContainerStyle={{ paddingBottom: 50 }}
        >
          {isDesktop && orders.length > 0 && (
            <View className="flex-row px-8 py-4 mb-4 bg-gray-200 rounded-t-xl border-b border-gray-300">
              <Text className="w-20 font-bold text-gray-600 text-xs uppercase">
                ID
              </Text>
              <Text className="flex-1 font-bold text-gray-600 text-xs uppercase">
                Customer
              </Text>
              <Text className="flex-[1.5] font-bold text-gray-600 text-xs uppercase">
                Items
              </Text>
              <Text className="w-24 font-bold text-gray-600 text-xs uppercase">
                Total
              </Text>
              <Text className="w-32 font-bold text-gray-600 text-xs uppercase">
                Payment
              </Text>
              <Text className="w-32 font-bold text-gray-600 text-xs uppercase text-center">
                Status
              </Text>
              <Text className="w-48 font-bold text-gray-600 text-xs uppercase text-right pr-2">
                Actions
              </Text>
            </View>
          )}

          {loading ? (
            <ActivityIndicator size="large" color="#3B82F6" className="mt-20" />
          ) : orders.length === 0 ? (
            <View className="items-center justify-center mt-20 opacity-50">
              <Feather name="inbox" size={64} color="#9CA3AF" />
              <Text className="text-gray-500 mt-4 text-lg">
                No orders found.
              </Text>
            </View>
          ) : (
            filteredOrders.map((order) => {
              const isExpanded = expandedOrderIds.includes(order.id);
              const itemsToDisplay = isExpanded
                ? order.order_items
                : [order.order_items[0]];
              const isProcessing = processingId === order.id;

              const hasCancelRequest =
                order.cancellation_status === "Processing" ||
                order.cancellation_status === "Pending";
              const orderDate = order.created_at
                ? new Date(order.created_at).toLocaleDateString()
                : "N/A";
              const statusColor = getStatusColor(order.status);
              const isRejected = order.cancellation_status === "Rejected";
              const isApproved = order.cancellation_status === "Approved";
              const hasRefundData = order.refunds && order.refunds.length > 0;
              const canViewInfo = isRejected || isApproved || hasRefundData;

              const isShipmentDelivered = order.shipments?.some(
                (shipment) =>
                  shipment.status === "Delivered" ||
                  shipment.actual_delivery_date !== null,
              );

              return (
                <View
                  key={order.id}
                  className={`bg-white rounded-2xl mb-5 border border-gray-200 shadow-sm hover:shadow-md transition-all overflow-hidden
    ${hasCancelRequest ? "border-orange-200 bg-orange-50/30" : ""}
  `}
                >
                  {/* MAIN ROW */}
                  <View className="p-5">
                    <View className="flex-row justify-between items-start gap-6">
                      {/* LEFT SIDE */}
                      <View className="flex-1">
                        {/* TOP */}
                        <View className="flex-row items-center gap-3 mb-2 flex-wrap">
                          <Text className="text-lg font-bold text-gray-900">
                            Order #{order.id}
                          </Text>

                          <View
                            className={`px-3 py-1 rounded-full ${statusColor}`}
                          >
                            <Text className="text-xs font-bold">
                              {order.status || "Unknown"}
                            </Text>
                          </View>

                          {hasCancelRequest && (
                            <View className="bg-orange-100 px-2 py-1 rounded-full">
                              <Text className="text-orange-700 text-xs font-bold">
                                Action Needed
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* CUSTOMER */}
                        <Text className="text-base font-semibold text-gray-800">
                          {order.customers?.first_name || "Guest"}{" "}
                          {order.customers?.last_name || ""}
                        </Text>

                        {/* META INFO */}
                        <View className="flex-row flex-wrap items-center gap-3 mt-2">
                          <Text className="text-sm text-gray-500">
                            {order.order_items.length} item(s)
                          </Text>

                          <View className="w-1 h-1 bg-gray-300 rounded-full" />

                          <Text className="text-sm text-blue-600 font-medium">
                            {order.payment_method || "Unknown"}
                          </Text>

                          <View className="w-1 h-1 bg-gray-300 rounded-full" />

                          <Text className="text-sm text-gray-500">
                            {orderDate}
                          </Text>
                        </View>

                        {/* QUICK ITEM PREVIEW */}
                        <View className="mt-4">
                          {order.order_items.slice(0, 2).map((item, idx) => {
                            const product = getProductInfo(item);

                            return (
                              <View
                                key={idx}
                                className="flex-row items-center mb-2"
                              >
                                {product?.image_url && (
                                  <Image
                                    source={{ uri: product.image_url }}
                                    className="w-10 h-10 rounded-lg bg-gray-100 mr-3"
                                  />
                                )}

                                <Text
                                  className="text-sm text-gray-700"
                                  numberOfLines={1}
                                >
                                  {product?.product_name || "Unknown Item"}

                                  <Text className="text-gray-400">
                                    {" "}
                                    x{item.quantity}
                                  </Text>
                                </Text>
                              </View>
                            );
                          })}

                          {order.order_items.length > 2 && (
                            <Text className="text-xs text-gray-400 mt-1">
                              +{order.order_items.length - 2} more item(s)
                            </Text>
                          )}
                        </View>
                      </View>

                      {/* RIGHT SIDE */}
                      <View className="items-end justify-between min-w-[220px]">
                        {/* TOTAL */}
                        <View className="items-end">
                          <Text className="text-xs uppercase text-gray-400 font-bold">
                            Total
                          </Text>

                          <Text className="text-2xl font-bold text-gray-900">
                            ₱{order.total_amount.toLocaleString()}
                          </Text>
                        </View>

                        {/* ACTIONS */}
                        <View className="flex-row items-center gap-2 mt-6 flex-wrap justify-end">
                          {/* TO PAY */}
                          {order.status === "To Pay" && !hasCancelRequest && (
                            <TouchableOpacity
                              onPress={() => updateStatus(order.id, "To Ship")}
                              disabled={isProcessing}
                              className="bg-indigo-600 px-4 py-2 rounded-xl"
                            >
                              {isProcessing ? (
                                <ActivityIndicator color="#fff" size="small" />
                              ) : (
                                <Text className="text-white text-sm font-bold">
                                  Confirm Payment
                                </Text>
                              )}
                            </TouchableOpacity>
                          )}

                          {/* TO SHIP */}
                          {order.status === "To Ship" && !hasCancelRequest && (
                            <TouchableOpacity
                              onPress={() => handleShipOrder(order, false)}
                              className="bg-blue-600 px-4 py-2 rounded-xl flex-row items-center"
                            >
                              <Feather
                                name="truck"
                                size={14}
                                color="white"
                                style={{ marginRight: 6 }}
                              />

                              <Text className="text-white text-sm font-bold">
                                Ship Order
                              </Text>
                            </TouchableOpacity>
                          )}

                          {/* TO RECEIVE */}
                          {order.status === "To Receive" &&
                            !hasCancelRequest && (
                              <>
                                {!isShipmentDelivered ? (
                                  <TouchableOpacity
                                    onPress={() =>
                                      handleDeliverOrder(
                                        order.id,
                                        order.user_id,
                                      )
                                    }
                                    className="bg-green-600 px-4 py-2 rounded-xl flex-row items-center"
                                  >
                                    <Feather
                                      name="package"
                                      size={14}
                                      color="white"
                                      style={{ marginRight: 6 }}
                                    />

                                    <Text className="text-white text-sm font-bold">
                                      Mark Delivered
                                    </Text>
                                  </TouchableOpacity>
                                ) : (
                                  <View className="bg-green-100 px-4 py-2 rounded-xl">
                                    <Text className="text-green-700 text-sm font-bold">
                                      Delivered
                                    </Text>
                                  </View>
                                )}
                              </>
                            )}

                          {/* REVIEW REQUEST */}
                          {hasCancelRequest && (
                            <TouchableOpacity
                              onPress={() => openRefundModal(order)}
                              className="bg-orange-100 border border-orange-300 px-4 py-2 rounded-xl flex-row items-center"
                            >
                              <Feather
                                name="alert-circle"
                                size={14}
                                color="#EA580C"
                                style={{ marginRight: 6 }}
                              />

                              <Text className="text-orange-700 text-sm font-bold">
                                Review Request
                              </Text>
                            </TouchableOpacity>
                          )}

                          {/* EXPAND BUTTON */}
                          <TouchableOpacity
                            onPress={() => toggleExpand(order.id)}
                            className="bg-gray-100 p-2 rounded-xl border border-gray-200"
                          >
                            <Feather
                              name={isExpanded ? "chevron-up" : "chevron-down"}
                              size={18}
                              color="#555"
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* EXPANDED SECTION */}
                  {isExpanded && (
                    <View className="border-t border-gray-100 px-5 py-5 bg-gray-50">
                      <View className="grid grid-cols-2 gap-6">
                        {/* ITEMS */}
                        <View className="mb-5">
                          <Text className="text-sm font-bold text-gray-800 mb-3">
                            Order Items
                          </Text>

                          {order.order_items.map((item, idx) => {
                            const product = getProductInfo(item);

                            return (
                              <View
                                key={idx}
                                className="flex-row items-center mb-3"
                              >
                                {product?.image_url && (
                                  <Image
                                    source={{ uri: product.image_url }}
                                    className="w-12 h-12 rounded-lg mr-3"
                                  />
                                )}

                                <View>
                                  <Text className="text-sm font-medium text-gray-800">
                                    {product?.product_name}
                                  </Text>

                                  <Text className="text-xs text-gray-500">
                                    Quantity: {item.quantity}
                                  </Text>
                                </View>
                              </View>
                            );
                          })}
                        </View>

                        {/* PAYMENT */}
                        <View className="mb-5">
                          <Text className="text-sm font-bold text-gray-800 mb-3">
                            Payment Info
                          </Text>

                          <View className="space-y-2">
                            <Text className="text-sm text-gray-600">
                              Method: {order.payment_method}
                            </Text>

                            <Text className="text-sm text-gray-600">
                              Ref #: {order.payment_ref_no || "N/A"}
                            </Text>

                            {order.payment_proof_url && (
                              <TouchableOpacity
                                onPress={() => openPaymentModal(order)}
                                className="bg-blue-100 self-start px-3 py-2 rounded-lg mt-2"
                              >
                                <Text className="text-blue-700 text-sm font-bold">
                                  View Proof
                                </Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>

                        {/* SHIPMENT */}
                        <View>
                          <Text className="text-sm font-bold text-gray-800 mb-3">
                            Shipment
                          </Text>

                          <Text className="text-sm text-gray-600">
                            Courier: {order.shipments?.[0]?.courier || "N/A"}
                          </Text>

                          <Text className="text-sm text-gray-600 mt-1">
                            Tracking:{" "}
                            {order.shipments?.[0]?.tracking_number || "N/A"}
                          </Text>
                        </View>

                        {/* EXTRA ACTIONS */}
                        <View>
                          <Text className="text-sm font-bold text-gray-800 mb-3">
                            Quick Actions
                          </Text>

                          <View className="flex-row flex-wrap gap-2">
                            <TouchableOpacity
                              onPress={() => handleShipOrder(order, true)}
                              className="bg-white border border-gray-200 px-3 py-2 rounded-lg"
                            >
                              <Text className="text-sm text-gray-700">
                                View Shipment
                              </Text>
                            </TouchableOpacity>

                            {canViewInfo && (
                              <TouchableOpacity
                                onPress={() => openRefundDetails(order)}
                                className="bg-red-50 border border-red-200 px-3 py-2 rounded-lg"
                              >
                                <Text className="text-sm text-red-700">
                                  Refund Details
                                </Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>

        {/* ... [MODALS] ... */}
        {/* All Modals are kept exactly as they were, rendered here at the bottom of the content view */}
        <Modal
          visible={showRefundDetailsModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowRefundDetailsModal(false)}
        >
          <View className="flex-1 bg-black/50 justify-center items-center p-4">
            <View className="bg-white w-full max-w-md rounded-2xl p-6 shadow-xl">
              <View className="flex-row justify-between items-center mb-4">
                <Text className="text-xl font-bold text-gray-900">
                  Request Details
                </Text>
                <TouchableOpacity
                  onPress={() => setShowRefundDetailsModal(false)}
                >
                  <Feather name="x" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              {selectedRefundInfo && (
                <ScrollView
                  className="max-h-[500px]"
                  showsVerticalScrollIndicator={false}
                >
                  <View className="space-y-4">
                    <View
                      className={`p-3 rounded-lg flex-row justify-center items-center mb-2 ${selectedRefundInfo.status === "Approved" ? "bg-green-100" : "bg-red-100"}`}
                    >
                      <Feather
                        name={
                          selectedRefundInfo.status === "Approved"
                            ? "check-circle"
                            : "x-circle"
                        }
                        size={18}
                        color={
                          selectedRefundInfo.status === "Approved"
                            ? "green"
                            : "red"
                        }
                        style={{ marginRight: 8 }}
                      />
                      <Text
                        className={`font-bold ${selectedRefundInfo.status === "Approved" ? "text-green-800" : "text-red-800"}`}
                      >
                        This request was {selectedRefundInfo.status}
                      </Text>
                    </View>
                    <View className="flex-row gap-4">
                      <View className="flex-1 bg-gray-50 p-3 rounded-lg">
                        <Text className="text-xs text-gray-500 font-bold uppercase">
                          Date Processed
                        </Text>
                        <Text className="text-gray-900 font-bold text-sm mt-1">
                          {new Date(
                            selectedRefundInfo.date,
                          ).toLocaleDateString()}
                        </Text>
                      </View>
                      <View className="flex-1 bg-red-50 p-3 rounded-lg">
                        <Text className="text-xs text-gray-500 font-bold uppercase">
                          Amount
                        </Text>
                        <Text className="text-red-700 font-bold text-sm mt-1">
                          ₱{selectedRefundInfo.amount.toLocaleString()}
                        </Text>
                      </View>
                    </View>
                    <View className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                      <Text className="text-xs text-gray-500 font-bold uppercase mb-1">
                        Reason
                      </Text>
                      <Text className="text-gray-800 text-sm leading-5">
                        {selectedRefundInfo.reason || "No reason recorded"}
                      </Text>
                    </View>
                    <View>
                      <Text className="text-xs text-gray-500 font-bold uppercase mb-2">
                        Proof Image
                      </Text>
                      {selectedRefundInfo.proofUrl ? (
                        <TouchableOpacity
                          onPress={() =>
                            setViewImage(selectedRefundInfo.proofUrl)
                          }
                        >
                          <Image
                            source={{ uri: selectedRefundInfo.proofUrl }}
                            className="w-full h-56 rounded-lg bg-gray-100 border border-gray-200"
                            resizeMode="cover"
                          />
                          <View className="absolute bottom-2 right-2 bg-black/50 px-2 py-1 rounded">
                            <Text className="text-white text-xs">
                              Tap to zoom
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ) : (
                        <View className="w-full h-24 bg-gray-50 rounded-lg items-center justify-center border border-dashed border-gray-300">
                          <Text className="text-gray-400 italic text-sm">
                            No image proof provided
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>

        <Modal
          visible={showRefundModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowRefundModal(false)}
        >
          <View className="flex-1 bg-black/50 justify-center items-center p-4">
            <View className="bg-white w-full max-w-md rounded-2xl p-6 shadow-xl">
              <View className="flex-row justify-between items-center mb-4">
                <Text className="text-xl font-bold text-gray-900">
                  Review Request
                </Text>
                <TouchableOpacity onPress={() => setShowRefundModal(false)}>
                  <Feather name="x" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              {selectedOrder && (
                <ScrollView
                  className="max-h-[500px]"
                  showsVerticalScrollIndicator={false}
                >
                  <View className="space-y-4">
                    <View className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                      <Text className="text-xs text-gray-500 font-bold uppercase mb-1">
                        Customer s Reason
                      </Text>
                      <Text className="text-gray-800 text-sm leading-5">
                        {selectedOrder.cancellation_reason ||
                          "No reason provided"}
                      </Text>
                    </View>
                    <View>
                      <Text className="text-xs text-gray-500 font-bold uppercase mb-2">
                        Proof Image
                      </Text>
                      {selectedOrder.cancellation_proof_url ? (
                        <TouchableOpacity
                          onPress={() =>
                            setViewImage(selectedOrder.cancellation_proof_url)
                          }
                        >
                          <Image
                            source={{
                              uri: selectedOrder.cancellation_proof_url,
                            }}
                            className="w-full h-48 rounded-lg bg-gray-100 border border-gray-200"
                            resizeMode="cover"
                          />
                          <View className="absolute bottom-2 right-2 bg-black/50 px-2 py-1 rounded">
                            <Text className="text-white text-xs">
                              Tap to zoom
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ) : (
                        <View className="w-full h-24 bg-gray-50 rounded-lg items-center justify-center border border-dashed border-gray-300">
                          <Text className="text-gray-400 italic text-sm">
                            No image proof provided
                          </Text>
                        </View>
                      )}
                    </View>

                    <View className="flex-row gap-3 mt-4 border-t border-gray-100 pt-4">
                      <TouchableOpacity
                        onPress={() =>
                          selectedOrder &&
                          handleReviewRequest(
                            selectedOrder,
                            "Rejected",
                            selectedOrder.status === "Return/Refunded"
                              ? "Return"
                              : "Cancel",
                          )
                        }
                        className="flex-1 bg-red-100 py-3 rounded-xl items-center border border-red-200"
                      >
                        <Text className="text-red-700 font-bold">Reject</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          selectedOrder &&
                          handleReviewRequest(
                            selectedOrder,
                            "Approved",
                            selectedOrder.status === "Return/Refunded"
                              ? "Return"
                              : "Cancel",
                          )
                        }
                        className="flex-1 bg-green-600 py-3 rounded-xl items-center shadow-md"
                      >
                        <Text className="text-white font-bold">Approve</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>

        <Modal
          visible={showPaymentModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowPaymentModal(false)}
        >
          <View className="flex-1 bg-black/50 justify-center items-center p-4">
            <View className="bg-white w-full max-w-md rounded-2xl p-6 shadow-xl">
              <View className="flex-row justify-between items-center mb-4">
                <Text className="text-xl font-bold text-gray-900">
                  Payment Details
                </Text>
                <TouchableOpacity onPress={() => setShowPaymentModal(false)}>
                  <Feather name="x" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              {selectedOrder && (
                <View className="space-y-4">
                  <View className="flex-row gap-4">
                    <View className="flex-1 bg-blue-50 p-3 rounded-lg">
                      <Text className="text-xs text-gray-500 uppercase font-bold">
                        Reference No.
                      </Text>
                      <Text className="text-blue-800 font-bold text-sm mt-1">
                        {selectedOrder.payment_ref_no || "N/A"}
                      </Text>
                    </View>
                    <View className="flex-1 bg-green-50 p-3 rounded-lg">
                      <Text className="text-xs text-gray-500 uppercase font-bold">
                        GCash Number
                      </Text>
                      <Text className="text-green-800 font-bold text-sm mt-1">
                        {selectedOrder.payment_phone_no || "N/A"}
                      </Text>
                    </View>
                  </View>
                  <View>
                    <Text className="text-xs text-gray-500 font-bold uppercase mb-2">
                      Screenshot
                    </Text>
                    {selectedOrder.payment_proof_url ? (
                      <TouchableOpacity
                        onPress={() =>
                          setViewImage(selectedOrder.payment_proof_url)
                        }
                      >
                        <Image
                          source={{ uri: selectedOrder.payment_proof_url }}
                          className="w-full h-64 rounded-lg bg-gray-100 border border-gray-200"
                          resizeMode="contain"
                        />
                      </TouchableOpacity>
                    ) : (
                      <Text className="text-gray-400 italic">
                        No screenshot available
                      </Text>
                    )}
                  </View>
                </View>
              )}
            </View>
          </View>
        </Modal>

        <Modal
          visible={showShipmentModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowShipmentModal(false)}
        >
          <View className="flex-1 bg-black/50 justify-center items-center p-4">
            <View className="bg-white w-full max-w-md rounded-2xl p-6 shadow-xl">
              <Text className="text-xl font-bold text-gray-900 mb-4">
                {isShipmentReadOnly ? "Shipment Details" : "Edit Shipment"}
              </Text>
              <View className="mb-4">
                <Text className="text-sm font-medium text-gray-700 mb-1">
                  Courier
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    if (!isShipmentReadOnly) setShowCourierPicker(true);
                  }}
                  className={`border rounded-lg p-3 flex-row justify-between items-center
      ${isShipmentReadOnly ? "bg-gray-100 border-gray-200" : "bg-white border-gray-300"}`}
                >
                  <Text
                    className={`text-base ${courier ? "text-gray-900" : "text-gray-400"} ${isShipmentReadOnly ? "text-gray-500" : ""}`}
                  >
                    {courier || "Select a courier..."}
                  </Text>
                  {!isShipmentReadOnly && (
                    <Feather name="chevron-down" size={18} color="#9CA3AF" />
                  )}
                </TouchableOpacity>
              </View>

              {/* Courier Picker Modal */}
              {/* Courier Picker Modal */}
              <Modal
                visible={showCourierPicker}
                transparent
                animationType="fade"
                onRequestClose={() => setShowCourierPicker(false)}
              >
                <TouchableWithoutFeedback
                  onPress={() => setShowCourierPicker(false)}
                >
                  <View className="flex-1 bg-black/50 justify-center items-center p-4">
                    <TouchableWithoutFeedback>
                      <View
                        className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden"
                        style={
                          Platform.OS === "web"
                            ? { maxHeight: 480 }
                            : { maxHeight: 420 }
                        }
                      >
                        {/* Header */}
                        <View className="flex-row justify-between items-center px-5 py-4 border-b border-gray-100">
                          <Text className="text-lg font-bold text-gray-900">
                            Select Courier
                          </Text>
                          <TouchableOpacity
                            onPress={() => setShowCourierPicker(false)}
                            className="p-1 rounded-full bg-gray-100"
                          >
                            <Feather name="x" size={18} color="#666" />
                          </TouchableOpacity>
                        </View>

                        {/* List */}
                        <ScrollView
                          showsVerticalScrollIndicator={false}
                          contentContainerStyle={{ padding: 12 }}
                        >
                          {COURIERS.map((c) => (
                            <TouchableOpacity
                              key={c}
                              onPress={() => {
                                setcourier(c);
                                setShowCourierPicker(false);
                              }}
                              className={`flex-row justify-between items-center px-4 py-3 mb-1 rounded-xl
                  ${
                    courier === c
                      ? "bg-blue-50 border border-blue-200"
                      : "bg-gray-50 border border-gray-100"
                  }`}
                            >
                              <Text
                                className={`text-sm font-medium ${
                                  courier === c
                                    ? "text-blue-600 font-bold"
                                    : "text-gray-700"
                                }`}
                              >
                                {c}
                              </Text>
                              {courier === c && (
                                <Feather
                                  name="check-circle"
                                  size={16}
                                  color="#2563EB"
                                />
                              )}
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    </TouchableWithoutFeedback>
                  </View>
                </TouchableWithoutFeedback>
              </Modal>
              <View className="mb-4">
                <Text className="text-sm font-medium text-gray-700 mb-1">
                  Tracking Number
                </Text>
                <TextInput
                  value={trackingNumber}
                  onChangeText={setTrackingNumber}
                  className={`border rounded-lg p-3 text-base ${isShipmentReadOnly ? "bg-gray-100 border-gray-200 text-gray-500" : "border-gray-300 bg-white"}`}
                  editable={!isShipmentReadOnly}
                  placeholder="TRACK-12345"
                />
              </View>
              <View className="mb-6">
                <Text className="text-sm font-medium text-gray-700 mb-1">
                  Estimated Delivery
                </Text>
                <TextInput
                  value={estimatedDate}
                  onChangeText={setEstimatedDate}
                  className={`border rounded-lg p-3 text-base ${isShipmentReadOnly ? "bg-gray-100 border-gray-200 text-gray-500" : "border-gray-300 bg-white"}`}
                  editable={!isShipmentReadOnly}
                  placeholder="YYYY-MM-DD"
                />
              </View>
              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={() => setShowShipmentModal(false)}
                  className="flex-1 bg-gray-200 py-3 rounded-xl items-center"
                >
                  <Text className="text-gray-700 font-bold">Close</Text>
                </TouchableOpacity>
                {!isShipmentReadOnly && (
                  <TouchableOpacity
                    onPress={saveShipment}
                    className="flex-1 bg-blue-600 py-3 rounded-xl items-center"
                  >
                    <Text className="text-white font-bold">Save</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          visible={!!viewImage}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setViewImage(null)}
        >
          <View className="flex-1 bg-black/95 justify-center items-center p-4 relative">
            <TouchableOpacity
              onPress={() => setViewImage(null)}
              className="absolute top-10 right-6 p-3 bg-white/10 rounded-full z-50"
            >
              <Feather name="x" size={24} color="white" />
            </TouchableOpacity>
            {viewImage && (
              <Image
                source={{ uri: viewImage }}
                className="w-full h-full"
                resizeMode="contain"
              />
            )}
          </View>
        </Modal>
      </View>
    </View>
  );
}
