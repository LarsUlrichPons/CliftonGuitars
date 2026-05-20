import { Feather } from "@expo/vector-icons";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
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
import AdminSidebar from "../../components/AdminSidebar";
import { supabase } from "../../lib/supabase";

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
  // --- Responsive Breakpoints ---
  const isDesktop = width >= 1024;
  const isTablet = width >= 768 && width < 1024;
  const isMobile = width < 768;

  // --- Sidebar State ---
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("All");
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Modal States
  const [viewImage, setViewImage] = useState<string | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [showRefundDetailsModal, setShowRefundDetailsModal] = useState(false);
  const [showShipmentModal, setShowShipmentModal] = useState(false);

  // Grouped Selections for Modals
  const [selectedGroupOrders, setSelectedGroupOrders] = useState<Order[]>([]);
  const [selectedSingleOrder, setSelectedSingleOrder] = useState<Order | null>(
    null,
  );

  const [selectedRefundInfo, setSelectedRefundInfo] = useState<{
    status: "Approved" | "Rejected";
    amount: number;
    reason: string | null;
    date: string;
    proofUrl: string | null;
  } | null>(null);

  const [isShipmentReadOnly, setIsShipmentReadOnly] = useState(false);
  const [expandedGroupIds, setExpandedGroupIds] = useState<string[]>([]);

  // Shipment Form
  const [courier, setcourier] = useState("");
  const [showCourierPicker, setShowCourierPicker] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [estimatedDate, setEstimatedDate] = useState("");

  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFilter, setSearchFilter] = useState("All");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);
    };
    fetchUser();
  }, []);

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

  // 1. FILTERING
  const filteredOrders = orders.filter((order) => {
    const query = searchQuery.toLowerCase();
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
    if (activeTab === "All") return true;
    if (order.cancellation_status === "Pending")
      return activeTab === "Cancelled";
    if (order.cancellation_status === "Processing")
      return activeTab === "Return/Refunded";
    return order.status === activeTab;
  });

  // 2. TRANSACTION GROUPING ENGINE
  const groupedTransactions = useMemo(() => {
    const groups: Record<string, any> = {};

    filteredOrders.forEach((order) => {
      let gKey = "";
      if (
        order.payment_method?.toLowerCase() === "gcash" &&
        order.payment_ref_no
      ) {
        gKey = `gcash_${order.payment_ref_no}`;
      } else {
        const timeKey = order.created_at
          ? order.created_at.substring(0, 16)
          : order.id.toString();
        gKey = `cod_${order.user_id}_${timeKey}`;
      }

      if (!groups[gKey]) {
        groups[gKey] = {
          groupId: gKey,
          user_id: order.user_id,
          customer: order.customers,
          payment_method: order.payment_method,
          payment_ref_no: order.payment_ref_no,
          payment_proof_url: order.payment_proof_url,
          created_at: order.created_at,
          total_amount: 0,
          orders: [],
          status: order.status,
          hasCancelRequest: false,
        };
      }

      groups[gKey].orders.push(order);
      groups[gKey].total_amount += order.total_amount;

      if (
        order.cancellation_status === "Pending" ||
        order.cancellation_status === "Processing"
      ) {
        groups[gKey].hasCancelRequest = true;
      }
    });

    return Object.values(groups)
      .map((group) => {
        group.orders.sort((a: Order, b: Order) => a.id - b.id);
        const baseId = group.orders[0].id;

        if (
          group.payment_method?.toLowerCase() === "gcash" &&
          group.payment_ref_no
        ) {
          group.display_id = `GCASH-${group.payment_ref_no.slice(-6)}`;
        } else {
          group.display_id = `TRX-${baseId.toString().padStart(5, "0")}`;
        }

        return group;
      })
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
  }, [filteredOrders]);

  const fetchOrders = async () => {
    if (orders.length === 0) setLoading(true);
    let query = supabase
      .from("orders")
      .select(
        `
      *, customers ( first_name, last_name ),
      order_items ( quantity, products ( product_name, image_url ) ),
      shipments ( courier, tracking_number, estimated_delivery_date, status, actual_delivery_date ),
      refunds ( refund_amount, refund_reason, refund_date, refund_proof_url ) 
    `,
      )
      .order("created_at", { ascending: false });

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
    if (error) Alert.alert("Error", "Failed to load orders.");
    else setOrders((data as unknown as Order[]) || []);
    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      fetchOrders();
    }, [activeTab]),
  );

  // --- BULK ACTION HANDLERS ---
  const updateGroupStatus = async (
    groupId: string,
    orderIds: number[],
    newStatus: string,
    userId: string,
  ) => {
    setProcessingId(groupId);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: newStatus as any })
        .in("id", orderIds);
      if (error) throw error;

      if (newStatus === "To Ship") {
        await notifyUser(
          userId,
          "Payment Confirmed ✅",
          `Your payment has been verified for your recent transaction. We are now preparing your items.`,
        );
      } else if (newStatus === "Cancelled") {
        // Handle Rejections directly from the To Pay tab
        await notifyUser(
          userId,
          "Transaction Rejected ❌",
          `Your unpaid transaction was rejected and cancelled. If you believe this is a mistake, please contact support.`,
        );
      }

      fetchOrders();
      if (Platform.OS !== "web")
        Alert.alert("Success", `Orders marked as ${newStatus}`);
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleShipGroup = (groupOrders: Order[], readOnly: boolean = false) => {
    setSelectedGroupOrders(groupOrders);
    setIsShipmentReadOnly(readOnly);

    const firstShipment = groupOrders[0].shipments?.[0];
    setcourier(firstShipment?.courier || "");
    setTrackingNumber(firstShipment?.tracking_number || "");
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 3);
    setEstimatedDate(
      firstShipment?.estimated_delivery_date ||
        defaultDate.toISOString().split("T")[0],
    );
    setShowShipmentModal(true);
  };

  const saveShipmentForGroup = async () => {
    if (selectedGroupOrders.length === 0 || isShipmentReadOnly) return;
    setProcessingId(selectedGroupOrders[0].id.toString());
    try {
      for (const order of selectedGroupOrders) {
        const { data: existing } = await supabase
          .from("shipments")
          .select("id")
          .eq("order_id", order.id)
          .maybeSingle();
        const shipmentData = {
          order_id: order.id,
          courier,
          tracking_number: trackingNumber,
          estimated_delivery_date: estimatedDate,
          status: "In Transit" as any,
        };
        if (existing)
          await supabase
            .from("shipments")
            .update(shipmentData)
            .eq("order_id", order.id);
        else await supabase.from("shipments").insert(shipmentData);

        if (order.status === "To Ship") {
          await supabase
            .from("orders")
            .update({ status: "To Receive" as any })
            .eq("id", order.id);
        }
      }

      await notifyUser(
        selectedGroupOrders[0].user_id,
        "Transaction Shipped 🚚",
        `Your items are on the way! Courier: ${courier}, Tracking: ${trackingNumber}.`,
      );
      setShowShipmentModal(false);
      fetchOrders();
      Alert.alert(
        "Success",
        "Shipment details saved for all items in this transaction.",
      );
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeliverGroup = async (
    groupId: string,
    orderIds: number[],
    userId: string,
  ) => {
    setProcessingId(groupId);
    try {
      await supabase
        .from("shipments")
        .update({
          status: "Delivered" as any,
          actual_delivery_date: new Date().toISOString(),
        })
        .in("order_id", orderIds);

      await notifyUser(
        userId,
        "Package Delivered 📦",
        `Your transaction has been delivered! Please confirm receipt in the app.`,
      );
      fetchOrders();
      Alert.alert(
        "Success",
        "All items marked as delivered. Waiting for customer confirmation.",
      );
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleForceComplete = async (
    groupId: string,
    orderIds: number[],
    userId: string,
  ) => {
    const isConfirmed =
      Platform.OS === "web"
        ? window.confirm(
            "Force Complete this transaction? Use this only if the user forgot to confirm receipt.",
          )
        : true;

    if (Platform.OS === "web" && !isConfirmed) return;

    setProcessingId(groupId);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: "Completed" as any })
        .in("id", orderIds);
      if (error) throw error;

      await notifyUser(
        userId,
        "Transaction Completed 🎉",
        "Your order has been marked as completed. Thank you for shopping with us!",
      );
      fetchOrders();
      Alert.alert("Success", "Transaction manually marked as Completed.");
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  // --- ITEM LEVEL REFUND LOGIC ---
  const openRefundModal = (order: Order) => {
    setSelectedSingleOrder(order);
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
      const { data: orderItems } = await supabase
        .from("order_items")
        .select("product_id, quantity")
        .eq("order_id", orderId);
      if (orderItems && orderItems.length > 0) {
        for (const item of orderItems) {
          if (item.product_id && item.quantity) {
            const { data: inventory } = await supabase
              .from("inventory")
              .select("inventory_id, stock_quantity")
              .eq("product_id", item.product_id)
              .single();
            if (inventory) {
              await supabase
                .from("inventory")
                .update({
                  stock_quantity:
                    (inventory.stock_quantity || 0) + item.quantity,
                  last_update: new Date().toISOString(),
                })
                .eq("inventory_id", inventory.inventory_id);
            }
          }
        }
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleReviewRequest = async (
    order: Order,
    decision: "Approved" | "Rejected",
    type: "Cancel" | "Return",
  ) => {
    setProcessingId(order.id.toString());
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin not logged in");

      const updatePayload: any = { cancellation_status: decision };

      if (decision === "Approved") {
        updatePayload.status =
          type === "Cancel" ? "Cancelled" : "Return/Refunded";
        if (type === "Cancel") await restoreProductQuantities(order.id);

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

      await supabase.from("orders").update(updatePayload).eq("id", order.id);
      setShowRefundModal(false);
      fetchOrders();
      Alert.alert("Success", `Request ${decision}`);
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const toggleGroupExpand = (groupId: string) => {
    if (expandedGroupIds.includes(groupId))
      setExpandedGroupIds((prev) => prev.filter((id) => id !== groupId));
    else setExpandedGroupIds((prev) => [...prev, groupId]);
  };

  const openPaymentModal = (groupOrders: Order[]) => {
    setSelectedGroupOrders(groupOrders);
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

  const getProductInfo = (item: any) =>
    Array.isArray(item?.products) ? item.products[0] : item?.products;

  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      <AdminSidebar
        activeTab="orders"
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentUser={currentUser}
      />

      <View className="flex-1 h-full relative">
        {showFilterDropdown && (
          <TouchableWithoutFeedback
            onPress={() => setShowFilterDropdown(false)}
          >
            <View className="absolute top-0 left-0 right-0 bottom-0 z-40" />
          </TouchableWithoutFeedback>
        )}

        {/* HEADER SECTION */}
        <View className="bg-white px-4 md:px-6 py-4 border-b border-gray-200 flex-row justify-between items-center z-50 shadow-sm flex-wrap">
          <View className="flex-row items-center gap-3 md:gap-4 mb-2 md:mb-0">
            {!isDesktop && (
              <TouchableOpacity onPress={() => setIsSidebarOpen(true)}>
                <Feather name="menu" size={24} color="#374151" />
              </TouchableOpacity>
            )}
            <Text className="text-xl md:text-2xl font-bold text-gray-900">
              Client Orders
            </Text>
          </View>

          {/* DESKTOP SEARCH */}
          {isDesktop && (
            <View className="flex-row items-center gap-2">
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
                    Platform.OS === "web"
                      ? ({ outlineStyle: "none" } as any)
                      : {}
                  }
                  placeholderTextColor="#9CA3AF"
                />
                <Feather name="search" size={18} color="#9CA3AF" />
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
          )}
        </View>

        {/* MOBILE SEARCH */}
        {!isDesktop && (
          <View className="bg-white px-4 pb-4 border-b border-gray-200 z-40">
            <View className="bg-gray-100 px-4 py-2 rounded-full flex-row items-center border border-gray-200">
              <TouchableOpacity
                onPress={() => setShowFilterDropdown(!showFilterDropdown)}
                className="flex-row items-center border-r border-gray-300 pr-2 mr-2"
              >
                <Text className="text-sm font-medium text-gray-700 mr-1">
                  {searchFilter}
                </Text>
                <Feather name="chevron-down" size={14} color="#666" />
              </TouchableOpacity>
              <TextInput
                placeholder={`Search...`}
                value={searchQuery}
                onChangeText={setSearchQuery}
                className="flex-1 text-sm text-gray-700"
                placeholderTextColor="#9CA3AF"
              />
              <Feather name="search" size={18} color="#9CA3AF" />
            </View>
            {/* Mobile Filter Dropdown */}
            {showFilterDropdown && (
              <View className="absolute top-12 left-4 bg-white border border-gray-200 rounded-lg shadow-xl w-40 overflow-hidden z-50">
                {SEARCH_FILTERS.map((option) => (
                  <TouchableOpacity
                    key={option}
                    onPress={() => {
                      setSearchFilter(option);
                      setShowFilterDropdown(false);
                    }}
                    className={`px-4 py-3 border-b border-gray-50 ${searchFilter === option ? "bg-blue-50" : "bg-white"}`}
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
        )}

        <View className="bg-white border-b border-gray-200 z-20">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="px-2 md:px-4 py-2"
          >
            {TABS.map((tab) => (
              <TouchableOpacity
                key={tab}
                onPress={() => setActiveTab(tab)}
                className={`mr-2 px-3 md:px-4 py-2 rounded-full border ${activeTab === tab ? "bg-blue-50 border-blue-200" : "bg-white border-gray-200"}`}
              >
                <Text
                  className={`text-xs md:text-sm font-bold ${activeTab === tab ? "text-blue-600" : "text-gray-500"}`}
                >
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <ScrollView
          className="flex-1 p-4 md:p-6"
          contentContainerStyle={{ paddingBottom: 50 }}
        >
          {loading ? (
            <ActivityIndicator size="large" color="#3B82F6" className="mt-20" />
          ) : groupedTransactions.length === 0 ? (
            <View className="items-center justify-center mt-20 opacity-50">
              <Feather name="inbox" size={64} color="#9CA3AF" />
              <Text className="text-gray-500 mt-4 text-lg">
                No orders found.
              </Text>
            </View>
          ) : (
            groupedTransactions.map((group) => {
              const isExpanded = expandedGroupIds.includes(group.groupId);
              const isProcessing = processingId === group.groupId;
              const orderDate = group.created_at
                ? new Date(group.created_at).toLocaleDateString()
                : "N/A";

              const allOrderIds = group.orders.map((o: Order) => o.id);
              const groupStatusColor = getStatusColor(group.status);

              const isGroupShipmentDelivered = group.orders.every((o: Order) =>
                o.shipments?.some(
                  (s) =>
                    s.status === "Delivered" || s.actual_delivery_date !== null,
                ),
              );

              return (
                <View
                  key={group.groupId}
                  className={`bg-white rounded-2xl mb-5 border border-gray-200 shadow-sm overflow-hidden ${group.hasCancelRequest ? "border-orange-200 bg-orange-50/30" : ""}`}
                >
                  <View className="p-4 md:p-5">
                    {/* RESPONSIVE LAYOUT SWITCH: Flex-Col on Mobile, Flex-Row on Desktop */}
                    <View
                      className={`${isDesktop ? "flex-row justify-between items-start gap-6" : "flex-col gap-4"}`}
                    >
                      {/* LEFT: GROUP SUMMARY */}
                      <View className="flex-1 w-full">
                        <View className="flex-row items-center gap-2 md:gap-3 mb-2 flex-wrap">
                          <Text className="text-base md:text-lg font-bold text-gray-900">
                            Transaction {group.display_id}
                          </Text>
                          <View
                            className={`px-2 py-1 rounded-full ${groupStatusColor}`}
                          >
                            <Text className="text-[10px] md:text-xs font-bold">
                              {group.status || "Mixed"}
                            </Text>
                          </View>
                          {group.hasCancelRequest && (
                            <View className="bg-orange-100 px-2 py-1 rounded-full">
                              <Text className="text-orange-700 text-[10px] md:text-xs font-bold">
                                Action Needed
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text className="text-sm md:text-base font-semibold text-gray-800">
                          {group.customer?.first_name || "Guest"}{" "}
                          {group.customer?.last_name || ""}
                        </Text>
                        <View className="flex-row flex-wrap items-center gap-2 md:gap-3 mt-2">
                          <Text className="text-xs md:text-sm text-gray-500">
                            {group.orders.length} item(s)
                          </Text>
                          <View className="w-1 h-1 bg-gray-300 rounded-full" />
                          <Text className="text-xs md:text-sm text-blue-600 font-medium">
                            {group.payment_method || "Unknown"}
                          </Text>
                          <View className="w-1 h-1 bg-gray-300 rounded-full" />
                          <Text className="text-xs md:text-sm text-gray-500">
                            {orderDate}
                          </Text>
                        </View>
                      </View>

                      {/* RIGHT: ACTIONS & TOTAL */}
                      <View
                        className={`${isDesktop ? "items-end justify-between min-w-[220px]" : "w-full border-t border-gray-100 pt-4 mt-2"}`}
                      >
                        {/* Total Block */}
                        <View
                          className={`${isDesktop ? "items-end" : "flex-row justify-between items-center"}`}
                        >
                          <Text className="text-xs uppercase text-gray-400 font-bold">
                            Total Checkout
                          </Text>
                          <Text className="text-xl md:text-2xl font-bold text-gray-900">
                            ₱{group.total_amount.toLocaleString()}
                          </Text>
                        </View>

                        {/* --- CONSISTENT ACTION BUTTONS --- */}
                        <View
                          className={`${isDesktop ? "flex-row items-center gap-2 mt-6 flex-wrap justify-end" : "flex-row items-center gap-2 mt-4 flex-wrap w-full"}`}
                        >
                          {/* 1. To Pay Actions */}
                          {group.status === "To Pay" &&
                            !group.hasCancelRequest && (
                              <>
                                <TouchableOpacity
                                  onPress={() => {
                                    if (Platform.OS === "web") {
                                      if (
                                        window.confirm(
                                          "Are you sure you want to reject this unpaid transaction?",
                                        )
                                      ) {
                                        updateGroupStatus(
                                          group.groupId,
                                          allOrderIds,
                                          "Cancelled",
                                          group.user_id,
                                        );
                                      }
                                    } else {
                                      Alert.alert(
                                        "Reject Transaction",
                                        "Are you sure you want to reject this unpaid transaction?",
                                        [
                                          { text: "Cancel", style: "cancel" },
                                          {
                                            text: "Reject",
                                            style: "destructive",
                                            onPress: () =>
                                              updateGroupStatus(
                                                group.groupId,
                                                allOrderIds,
                                                "Cancelled",
                                                group.user_id,
                                              ),
                                          },
                                        ],
                                      );
                                    }
                                  }}
                                  disabled={isProcessing}
                                  className={`bg-red-50 border border-red-200 px-4 py-2.5 rounded-xl flex-row items-center justify-center hover:bg-red-100 transition-colors ${isMobile ? "flex-1" : ""}`}
                                >
                                  <Feather
                                    name="x-circle"
                                    size={14}
                                    color="#DC2626"
                                    style={{ marginRight: 6 }}
                                  />
                                  <Text className="text-red-600 text-sm font-bold">
                                    Reject
                                  </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                  onPress={() =>
                                    updateGroupStatus(
                                      group.groupId,
                                      allOrderIds,
                                      "To Ship",
                                      group.user_id,
                                    )
                                  }
                                  disabled={isProcessing}
                                  className={`bg-indigo-600 px-4 py-2.5 rounded-xl flex-row items-center justify-center hover:bg-indigo-700 transition-colors ${isMobile ? "flex-[1.5]" : ""}`}
                                >
                                  {isProcessing ? (
                                    <ActivityIndicator
                                      color="#fff"
                                      size="small"
                                    />
                                  ) : (
                                    <>
                                      <Feather
                                        name="check"
                                        size={14}
                                        color="white"
                                        style={{ marginRight: 6 }}
                                      />
                                      <Text className="text-white text-sm font-bold">
                                        Confirm All
                                      </Text>
                                    </>
                                  )}
                                </TouchableOpacity>
                              </>
                            )}

                          {/* 2. To Ship Actions */}
                          {group.status === "To Ship" &&
                            !group.hasCancelRequest && (
                              <TouchableOpacity
                                onPress={() =>
                                  handleShipGroup(group.orders, false)
                                }
                                className={`bg-blue-600 px-4 py-2.5 rounded-xl flex-row items-center justify-center hover:bg-blue-700 transition-colors ${isMobile ? "flex-1" : ""}`}
                              >
                                <Feather
                                  name="truck"
                                  size={14}
                                  color="white"
                                  style={{ marginRight: 6 }}
                                />
                                <Text className="text-white text-sm font-bold">
                                  Ship All
                                </Text>
                              </TouchableOpacity>
                            )}

                          {/* 3. To Receive Actions */}
                          {group.status === "To Receive" &&
                            !group.hasCancelRequest && (
                              <>
                                {!isGroupShipmentDelivered ? (
                                  <TouchableOpacity
                                    onPress={() =>
                                      handleDeliverGroup(
                                        group.groupId,
                                        allOrderIds,
                                        group.user_id,
                                      )
                                    }
                                    className={`bg-green-600 px-4 py-2.5 rounded-xl flex-row items-center justify-center hover:bg-green-700 transition-colors ${isMobile ? "flex-1" : ""}`}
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
                                  <View
                                    className={`flex-row gap-2 items-center ${isMobile ? "w-full justify-between" : ""}`}
                                  >
                                    <View className="bg-green-100 px-3 py-2.5 rounded-xl">
                                      <Text className="text-green-700 text-sm font-bold">
                                        Delivered
                                      </Text>
                                    </View>
                                    <TouchableOpacity
                                      onPress={() =>
                                        handleForceComplete(
                                          group.groupId,
                                          allOrderIds,
                                          group.user_id,
                                        )
                                      }
                                      disabled={isProcessing}
                                      className="bg-gray-800 px-3 py-2.5 rounded-xl flex-row items-center hover:bg-gray-900 transition-colors"
                                    >
                                      {isProcessing ? (
                                        <ActivityIndicator
                                          color="#fff"
                                          size="small"
                                        />
                                      ) : (
                                        <Text className="text-white text-sm font-bold">
                                          Force Complete
                                        </Text>
                                      )}
                                    </TouchableOpacity>
                                  </View>
                                )}
                              </>
                            )}

                          {/* 4. Cancelled, Refunded, or Action Needed Details */}
                          {(group.status === "Cancelled" ||
                            group.status === "Return/Refunded" ||
                            group.hasCancelRequest) && (
                            <TouchableOpacity
                              onPress={() => {
                                const targetOrder =
                                  group.orders.find(
                                    (o: Order) =>
                                      o.cancellation_status ||
                                      (o.refunds && o.refunds.length > 0),
                                  ) || group.orders[0];

                                if (
                                  targetOrder.cancellation_status ===
                                    "Pending" ||
                                  targetOrder.cancellation_status ===
                                    "Processing"
                                ) {
                                  openRefundModal(targetOrder);
                                } else {
                                  openRefundDetails(targetOrder);
                                }
                              }}
                              className={`${group.hasCancelRequest ? "bg-orange-100 border-orange-300" : "bg-gray-100 border-gray-200"} border px-4 py-2.5 rounded-xl flex-row items-center justify-center hover:opacity-80 transition-colors ${isMobile ? "flex-1" : ""}`}
                            >
                              <Feather
                                name={
                                  group.hasCancelRequest
                                    ? "alert-circle"
                                    : "file-text"
                                }
                                size={14}
                                color={
                                  group.hasCancelRequest ? "#EA580C" : "#4B5563"
                                }
                                style={{ marginRight: 6 }}
                              />
                              <Text
                                className={`${group.hasCancelRequest ? "text-orange-700" : "text-gray-700"} text-sm font-bold`}
                              >
                                {group.hasCancelRequest
                                  ? "Review Request"
                                  : "View Details"}
                              </Text>
                            </TouchableOpacity>
                          )}

                          <TouchableOpacity
                            onPress={() => toggleGroupExpand(group.groupId)}
                            className="bg-gray-100 p-2.5 rounded-xl border border-gray-200 items-center justify-center hover:bg-gray-200 transition-colors"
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

                  {/* EXPANDED ITEM VIEW */}
                  {isExpanded && (
                    <View className="border-t border-gray-100 px-4 md:px-5 py-4 md:py-5 bg-gray-50">
                      <Text className="text-sm font-bold text-gray-800 mb-3">
                        Individual Items
                      </Text>
                      {group.orders.map((order: Order) => {
                        const product = getProductInfo(order.order_items[0]);
                        return (
                          <View
                            key={order.id}
                            className={`flex-col md:flex-row md:items-center justify-between mb-3 bg-white p-3 rounded-lg border border-gray-100 gap-3`}
                          >
                            <View className="flex-row items-center flex-1">
                              {product?.image_url && (
                                <Image
                                  source={{ uri: product.image_url }}
                                  className="w-12 h-12 rounded-lg mr-3"
                                />
                              )}
                              <View className="flex-1">
                                <Text className="text-sm font-bold text-gray-800">
                                  Order #{order.id}
                                </Text>
                                <Text
                                  className="text-xs md:text-sm font-medium text-gray-600"
                                  numberOfLines={1}
                                >
                                  {product?.product_name}
                                </Text>
                                <Text className="text-xs text-gray-500">
                                  Qty: {order.order_items[0]?.quantity || 0} | ₱
                                  {order.total_amount.toLocaleString()}
                                </Text>
                              </View>
                            </View>
                          </View>
                        );
                      })}

                      {/* Payment & Shipment Box -> Responsive Stack */}
                      <View
                        className={`${isDesktop ? "flex-row mt-4 pt-4 border-t border-gray-200" : "flex-col mt-4 pt-4 border-t border-gray-200"}`}
                      >
                        <View
                          className={`${isDesktop ? "flex-1 border-r border-gray-200 pr-4" : "w-full border-b border-gray-200 pb-4 mb-4"}`}
                        >
                          <Text className="text-xs font-bold text-gray-800 uppercase mb-2">
                            Payment Details
                          </Text>
                          <Text className="text-xs text-gray-600">
                            Method: {group.payment_method}
                          </Text>
                          <Text className="text-xs text-gray-600">
                            Ref #: {group.payment_ref_no || "N/A"}
                          </Text>
                          {group.payment_proof_url && (
                            <TouchableOpacity
                              onPress={() => openPaymentModal(group.orders)}
                              className="mt-2"
                            >
                              <Text className="text-blue-600 text-xs font-bold hover:underline">
                                View Receipt
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>

                        <View
                          className={`${isDesktop ? "flex-1 pl-4" : "w-full"}`}
                        >
                          <Text className="text-xs font-bold text-gray-800 uppercase mb-2">
                            Shipment Details
                          </Text>
                          <Text className="text-xs text-gray-600">
                            Courier:{" "}
                            {group.orders[0]?.shipments?.[0]?.courier || "N/A"}
                          </Text>
                          <Text className="text-xs text-gray-600">
                            Tracking:{" "}
                            {group.orders[0]?.shipments?.[0]?.tracking_number ||
                              "N/A"}
                          </Text>
                          <TouchableOpacity
                            onPress={() => handleShipGroup(group.orders, true)}
                            className="mt-2"
                          >
                            <Text className="text-blue-600 text-xs font-bold hover:underline">
                              View Full Details
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>

        {/* MODALS */}
        <Modal
          visible={showRefundDetailsModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowRefundDetailsModal(false)}
        >
          <View className="flex-1 bg-black/50 justify-center items-center p-4 z-50">
            <View className="bg-white w-full max-w-md rounded-2xl p-5 md:p-6 shadow-xl">
              <View className="flex-row justify-between items-center mb-4">
                <Text className="text-lg md:text-xl font-bold text-gray-900">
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
                  <View className="space-y-4 gap-4">
                    <View
                      className={`p-3 rounded-lg flex-row justify-center items-center ${selectedRefundInfo.status === "Approved" ? "bg-green-100" : "bg-red-100"}`}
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
                    <View
                      className={`${isMobile ? "flex-col gap-3" : "flex-row gap-4"}`}
                    >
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
                    <View className="bg-gray-50 p-3 rounded-lg border border-gray-100 mt-4">
                      <Text className="text-xs text-gray-500 font-bold uppercase mb-1">
                        Reason
                      </Text>
                      <Text className="text-gray-800 text-sm leading-5">
                        {selectedRefundInfo.reason || "No reason recorded"}
                      </Text>
                    </View>
                    <View className="mt-4">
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
                            className="w-full h-48 md:h-56 rounded-lg bg-gray-100 border border-gray-200"
                            resizeMode="cover"
                          />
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
          <View className="flex-1 bg-black/50 justify-center items-center p-4 z-50">
            <View className="bg-white w-full max-w-md rounded-2xl p-5 md:p-6 shadow-xl">
              <View className="flex-row justify-between items-center mb-4">
                <Text className="text-lg md:text-xl font-bold text-gray-900">
                  Review Request
                </Text>
                <TouchableOpacity onPress={() => setShowRefundModal(false)}>
                  <Feather name="x" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              {selectedSingleOrder && (
                <ScrollView
                  className="max-h-[500px]"
                  showsVerticalScrollIndicator={false}
                >
                  <View className="space-y-4 gap-4">
                    <View className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                      <Text className="text-xs text-gray-500 font-bold uppercase mb-1">
                        Customers Reason
                      </Text>
                      <Text className="text-gray-800 text-sm leading-5">
                        {selectedSingleOrder.cancellation_reason ||
                          "No reason provided"}
                      </Text>
                    </View>
                    <View className="mt-2">
                      <Text className="text-xs text-gray-500 font-bold uppercase mb-2">
                        Proof Image
                      </Text>
                      {selectedSingleOrder.cancellation_proof_url ? (
                        <TouchableOpacity
                          onPress={() =>
                            setViewImage(
                              selectedSingleOrder.cancellation_proof_url,
                            )
                          }
                        >
                          <Image
                            source={{
                              uri: selectedSingleOrder.cancellation_proof_url,
                            }}
                            className="w-full h-40 md:h-48 rounded-lg bg-gray-100 border border-gray-200"
                            resizeMode="cover"
                          />
                        </TouchableOpacity>
                      ) : (
                        <View className="w-full h-24 bg-gray-50 rounded-lg items-center justify-center border border-dashed border-gray-300">
                          <Text className="text-gray-400 italic text-sm">
                            No image proof provided
                          </Text>
                        </View>
                      )}
                    </View>

                    <View
                      className={`flex-row gap-3 mt-4 border-t border-gray-100 pt-4`}
                    >
                      <TouchableOpacity
                        onPress={() =>
                          handleReviewRequest(
                            selectedSingleOrder,
                            "Rejected",
                            selectedSingleOrder.status === "Return/Refunded"
                              ? "Return"
                              : "Cancel",
                          )
                        }
                        className="flex-1 bg-red-50 py-3 rounded-xl items-center border border-red-200 hover:bg-red-100 transition-colors"
                      >
                        <Text className="text-red-700 font-bold">Reject</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          handleReviewRequest(
                            selectedSingleOrder,
                            "Approved",
                            selectedSingleOrder.status === "Return/Refunded"
                              ? "Return"
                              : "Cancel",
                          )
                        }
                        className="flex-1 bg-green-600 py-3 rounded-xl items-center shadow-md hover:bg-green-700 transition-colors"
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
          <View className="flex-1 bg-black/50 justify-center items-center p-4 z-50">
            <View className="bg-white w-full max-w-md rounded-2xl p-5 md:p-6 shadow-xl">
              <View className="flex-row justify-between items-center mb-4">
                <Text className="text-lg md:text-xl font-bold text-gray-900">
                  Payment Details
                </Text>
                <TouchableOpacity onPress={() => setShowPaymentModal(false)}>
                  <Feather name="x" size={24} color="#666" />
                </TouchableOpacity>
              </View>
              {selectedGroupOrders.length > 0 && (
                <View className="space-y-4 gap-4">
                  <View
                    className={`${isMobile ? "flex-col gap-3" : "flex-row gap-4"}`}
                  >
                    <View className="flex-1 bg-blue-50 p-3 rounded-lg">
                      <Text className="text-xs text-gray-500 uppercase font-bold">
                        Reference No.
                      </Text>
                      <Text className="text-blue-800 font-bold text-sm mt-1">
                        {selectedGroupOrders[0].payment_ref_no || "N/A"}
                      </Text>
                    </View>
                    <View className="flex-1 bg-green-50 p-3 rounded-lg">
                      <Text className="text-xs text-gray-500 uppercase font-bold">
                        GCash Number
                      </Text>
                      <Text className="text-green-800 font-bold text-sm mt-1">
                        {selectedGroupOrders[0].payment_phone_no || "N/A"}
                      </Text>
                    </View>
                  </View>
                  <View className="mt-2">
                    <Text className="text-xs text-gray-500 font-bold uppercase mb-2">
                      Screenshot
                    </Text>
                    {selectedGroupOrders[0].payment_proof_url ? (
                      <TouchableOpacity
                        onPress={() =>
                          setViewImage(
                            selectedGroupOrders[0].payment_proof_url!,
                          )
                        }
                      >
                        <Image
                          source={{
                            uri: selectedGroupOrders[0].payment_proof_url,
                          }}
                          className="w-full h-48 md:h-64 rounded-lg bg-gray-100 border border-gray-200"
                          resizeMode="contain"
                        />
                      </TouchableOpacity>
                    ) : (
                      <Text className="text-gray-400 italic text-sm">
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
          <View className="flex-1 bg-black/50 justify-center items-center p-4 z-50">
            <View className="bg-white w-full max-w-md rounded-2xl p-5 md:p-6 shadow-xl">
              <Text className="text-lg md:text-xl font-bold text-gray-900 mb-4">
                {isShipmentReadOnly
                  ? "Shipment Details"
                  : "Edit Shipment for Group"}
              </Text>

              <View className="mb-4">
                <Text className="text-sm font-medium text-gray-700 mb-1">
                  Courier
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    if (!isShipmentReadOnly) setShowCourierPicker(true);
                  }}
                  className={`border rounded-lg p-3 flex-row justify-between items-center ${isShipmentReadOnly ? "bg-gray-100 border-gray-200" : "bg-white border-gray-300 hover:border-gray-400"}`}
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

              <Modal
                visible={showCourierPicker}
                transparent
                animationType="fade"
                onRequestClose={() => setShowCourierPicker(false)}
              >
                <TouchableWithoutFeedback
                  onPress={() => setShowCourierPicker(false)}
                >
                  <View className="flex-1 bg-black/50 justify-center items-center p-4 z-[100]">
                    <TouchableWithoutFeedback>
                      <View
                        className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden"
                        style={
                          Platform.OS === "web"
                            ? { maxHeight: 480 }
                            : { maxHeight: 420 }
                        }
                      >
                        <View className="flex-row justify-between items-center px-5 py-4 border-b border-gray-100">
                          <Text className="text-lg font-bold text-gray-900">
                            Select Courier
                          </Text>
                          <TouchableOpacity
                            onPress={() => setShowCourierPicker(false)}
                            className="p-1 rounded-full bg-gray-100 hover:bg-gray-200"
                          >
                            <Feather name="x" size={18} color="#666" />
                          </TouchableOpacity>
                        </View>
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
                              className={`flex-row justify-between items-center px-4 py-3 mb-1 rounded-xl transition-colors ${courier === c ? "bg-blue-50 border border-blue-200" : "bg-gray-50 border border-gray-100 hover:bg-gray-100"}`}
                            >
                              <Text
                                className={`text-sm font-medium ${courier === c ? "text-blue-600 font-bold" : "text-gray-700"}`}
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
                  className={`border rounded-lg p-3 text-base ${isShipmentReadOnly ? "bg-gray-100 border-gray-200 text-gray-500" : "border-gray-300 bg-white hover:border-gray-400"}`}
                  editable={!isShipmentReadOnly}
                  placeholder="TRACK-12345"
                  style={
                    Platform.OS === "web"
                      ? ({ outlineStyle: "none" } as any)
                      : {}
                  }
                />
              </View>

              <View className="mb-6">
                <Text className="text-sm font-medium text-gray-700 mb-1">
                  Estimated Delivery
                </Text>
                <TextInput
                  value={estimatedDate}
                  onChangeText={setEstimatedDate}
                  className={`border rounded-lg p-3 text-base ${isShipmentReadOnly ? "bg-gray-100 border-gray-200 text-gray-500" : "border-gray-300 bg-white hover:border-gray-400"}`}
                  editable={!isShipmentReadOnly}
                  placeholder="YYYY-MM-DD"
                  style={
                    Platform.OS === "web"
                      ? ({ outlineStyle: "none" } as any)
                      : {}
                  }
                />
              </View>

              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={() => setShowShipmentModal(false)}
                  className="flex-1 bg-gray-200 py-3 rounded-xl items-center hover:bg-gray-300 transition-colors"
                >
                  <Text className="text-gray-700 font-bold">Close</Text>
                </TouchableOpacity>
                {!isShipmentReadOnly && (
                  <TouchableOpacity
                    onPress={saveShipmentForGroup}
                    className="flex-1 bg-blue-600 py-3 rounded-xl items-center hover:bg-blue-700 transition-colors"
                  >
                    <Text className="text-white font-bold">Save All</Text>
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
          <View className="flex-1 bg-black/95 justify-center items-center p-4 relative z-[999]">
            <TouchableOpacity
              onPress={() => setViewImage(null)}
              className="absolute top-10 right-6 p-3 bg-white/10 rounded-full z-50 hover:bg-white/20 transition-colors"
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
