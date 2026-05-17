/// <reference types="nativewind/types" />
import { Feather } from "@expo/vector-icons";
import { Stack, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import AdminSidebar from "../../components/AdminSidebar";
import { supabase } from "../../lib/supabase";

// ─── Types ───────────────────────────────────────────────────────────────────
type TopProduct = {
  product_name: string;
  total_sold: number;
  average_rating: number;
  total_ratings: number;
};

type RecentOrder = {
  id: string;
  created_at: string;
  total_amount: number;
  status: string;
};

type ReportStats = {
  totalRevenue: number;
  totalRefunded: number; // --- NEW: Track Capital Loss ---
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
  totalStock: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  returnedOrders: number; // --- NEW: Track Return Count ---
  totalReviews: number;
  avgRating: number;
  topReviewedProduct: string;
  highestRatedProduct: string;
  highestRatedScore: number;
  lowestStockProduct: string;
  highestStockProduct: string;
  lowestStockCount: number;
  highestStockCount: number;
  bestSellers: TopProduct[];
  recentOrders: RecentOrder[];
  monthlyRevenue: { month: string; revenue: number }[];
  ordersByStatus: { status: string; count: number }[];
};

// ─── Stat Card ───────────────────────────────────────────────────────────────
function StatCard({
  icon,
  iconBg,
  iconColor,
  label,
  value,
  sub,
}: {
  icon: string;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <View className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex-1 min-w-[150px]">
      <View className="flex-row items-center mb-3">
        <View className={`p-2 ${iconBg} rounded-xl mr-2`}>
          <Feather name={icon as any} size={15} color={iconColor} />
        </View>
        <Text
          className="text-gray-400 font-semibold uppercase text-[11px] tracking-widest flex-1"
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
      <Text
        className="text-2xl font-extrabold text-gray-900"
        adjustsFontSizeToFit
        numberOfLines={1}
      >
        {value}
      </Text>
      {sub && (
        <Text className="text-[12px] text-gray-400 mt-1" numberOfLines={2}>
          {sub}
        </Text>
      )}
    </View>
  );
}

// ─── Section Header ──────────────────────────────────────────────────────────
function SectionHeader({ title, icon }: { title: string; icon: string }) {
  return (
    <View className="flex-row items-center mb-3 mt-5">
      <View className="p-1.5 bg-amber-50 rounded-lg mr-2">
        <Feather name={icon as any} size={15} color="#F59E0B" />
      </View>
      <Text className="text-base font-bold text-gray-800 tracking-wide">
        {title}
      </Text>
    </View>
  );
}

// ─── Status Color ─────────────────────────────────────────────────────────────
function statusStyle(status: string) {
  switch (status) {
    case "Completed":
      return { bg: "bg-green-100", text: "text-green-700" };
    case "Cancelled":
      return { bg: "bg-red-100", text: "text-red-700" };
    case "Return/Refunded":
      return { bg: "bg-red-100", text: "text-red-800" };
    case "Pending":
      return { bg: "bg-yellow-100", text: "text-yellow-700" };
    default:
      return { bg: "bg-blue-100", text: "text-blue-700" };
  }
}

// ─── Rank Label ────────────────────────────────────────────────────
function rankLabel(i: number) {
  return `${i + 1}`;
}

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function Admin_Reports() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isMobile = width < 640;

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isPdfReady, setIsPdfReady] = useState(false);

  const [stats, setStats] = useState<ReportStats>({
    totalRevenue: 0,
    totalRefunded: 0, // --- NEW ---
    totalOrders: 0,
    totalCustomers: 0,
    totalProducts: 0,
    totalStock: 0,
    pendingOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
    returnedOrders: 0, // --- NEW ---
    totalReviews: 0,
    avgRating: 0,
    topReviewedProduct: "N/A",
    highestRatedProduct: "N/A",
    highestRatedScore: 0,
    lowestStockProduct: "N/A",
    highestStockProduct: "N/A",
    lowestStockCount: 0,
    highestStockCount: 0,
    bestSellers: [],
    recentOrders: [],
    monthlyRevenue: [],
    ordersByStatus: [],
  });

  // Load PDF libs
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const load = (src: string) =>
      new Promise<void>((res) => {
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        s.onload = () => res();
        document.body.appendChild(s);
      });
    (async () => {
      await load(
        "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
      );
      await load(
        "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js",
      );
      setIsPdfReady(true);
    })();
  }, []);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setCurrentUser(user);
    });
  }, []);

  // ── Fetch Stats ───────────────────────────────────────────────────────────
  const fetchStatistics = async () => {
    setLoading(true);
    try {
      // Orders
      const { data: orders } = await supabase
        .from("orders")
        .select("id, total_amount, status, created_at")
        .order("created_at", { ascending: false });

      const totalOrders = orders?.length || 0;

      const completedList =
        orders?.filter((o) => o.status === "Completed") || [];
      const totalRevenue = completedList.reduce(
        (s, o) => s + (o.total_amount || 0),
        0,
      );

      // --- NEW: Calculate Refunds ---
      const returnedList =
        orders?.filter((o) => o.status === "Return/Refunded") || [];
      const totalRefunded = returnedList.reduce(
        (s, o) => s + (o.total_amount || 0),
        0,
      );

      const pendingOrders =
        orders?.filter(
          (o) =>
            o.status &&
            !["Completed", "Cancelled", "Return/Refunded"].includes(o.status),
        ).length || 0;
      const cancelledOrders =
        orders?.filter((o) => o.status === "Cancelled").length || 0;

      const recentOrders: RecentOrder[] = (orders || [])
        .slice(0, 5)
        .map((o) => ({
          id: String(o.id),
          created_at: o.created_at || new Date().toISOString(),
          total_amount: o.total_amount || 0,
          status: o.status || "Pending",
        }));

      // Monthly revenue (last 6 months)
      const monthlyMap: Record<string, number> = {};
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.toLocaleString("default", {
          month: "short",
          year: "2-digit",
        });
        monthlyMap[key] = 0;
      }
      completedList.forEach((o) => {
        if (!o.created_at) return;
        const key = new Date(o.created_at).toLocaleString("default", {
          month: "short",
          year: "2-digit",
        });
        if (key in monthlyMap) monthlyMap[key] += o.total_amount || 0;
      });
      const monthlyRevenue = Object.entries(monthlyMap).map(
        ([month, revenue]) => ({ month, revenue }),
      );

      const statusCount: Record<string, number> = {};
      (orders || []).forEach((o) => {
        if (o.status) statusCount[o.status] = (statusCount[o.status] || 0) + 1;
      });
      const ordersByStatus = Object.entries(statusCount).map(
        ([status, count]) => ({ status, count }),
      );

      // Customers
      const { count: totalCustomers } = await supabase
        .from("customers")
        .select("*", { count: "exact", head: true });

      // Products & Inventory
      const { data: products, count: totalProducts } = await supabase
        .from("products")
        .select(
          "product_id, product_name, average_rating, total_ratings, inventory(stock_quantity)",
          { count: "exact" },
        );

      let totalStock = 0,
        highestStockCount = -1,
        lowestStockCount = 999999;
      let highestStockProduct = "N/A",
        lowestStockProduct = "N/A";
      let topReviewedProduct = "N/A",
        highestRatedProduct = "N/A",
        highestRatedScore = 0;
      let maxReviews = -1,
        maxRating = -1;

      if (products && products.length > 0) {
        products.forEach((p) => {
          const stock = p.inventory?.[0]?.stock_quantity || 0;
          totalStock += stock;
          if (stock > highestStockCount) {
            highestStockCount = stock;
            highestStockProduct = p.product_name;
          }
          if (stock < lowestStockCount) {
            lowestStockCount = stock;
            lowestStockProduct = p.product_name;
          }
          const rc = p.total_ratings || 0,
            ar = p.average_rating || 0;
          if (rc > maxReviews) {
            maxReviews = rc;
            topReviewedProduct = p.product_name;
          }
          if (ar > maxRating) {
            maxRating = ar;
            highestRatedProduct = p.product_name;
            highestRatedScore = ar;
          }
        });
      } else {
        lowestStockCount = 0;
        highestStockCount = 0;
      }

      // Best Sellers – units sold only
      const { data: orderItems } = await supabase
        .from("order_items")
        .select(
          "quantity, products(product_id, product_name, average_rating, total_ratings)",
        );

      const salesMap: Record<
        string,
        { total_sold: number; average_rating: number; total_ratings: number }
      > = {};
      (orderItems || []).forEach((item: any) => {
        const p = item.products;
        if (!p?.product_name) return;
        if (!salesMap[p.product_name])
          salesMap[p.product_name] = {
            total_sold: 0,
            average_rating: p.average_rating || 0,
            total_ratings: p.total_ratings || 0,
          };
        salesMap[p.product_name].total_sold += item.quantity || 0;
      });

      const bestSellers: TopProduct[] = Object.entries(salesMap)
        .map(([product_name, d]) => ({ product_name, ...d }))
        .sort((a, b) => b.total_sold - a.total_sold)
        .slice(0, 5);

      // Ratings
      const totalReviews = (products || []).reduce(
        (s, p) => s + (p.total_ratings || 0),
        0,
      );
      const avgRating = (() => {
        if (totalReviews === 0) return 0;
        const weighted = (products || []).reduce(
          (s, p) => s + (p.average_rating || 0) * (p.total_ratings || 0),
          0,
        );
        return weighted / totalReviews;
      })();

      setStats({
        totalRevenue,
        totalRefunded, // Set refunded amount
        totalOrders,
        totalCustomers: totalCustomers || 0,
        totalProducts: totalProducts || 0,
        totalStock,
        pendingOrders,
        completedOrders: completedList.length,
        cancelledOrders,
        returnedOrders: returnedList.length, // Set returned count
        totalReviews,
        avgRating,
        topReviewedProduct,
        highestRatedProduct,
        highestRatedScore,
        lowestStockProduct,
        highestStockProduct,
        lowestStockCount,
        highestStockCount,
        bestSellers,
        recentOrders,
        monthlyRevenue,
        ordersByStatus,
      });
    } catch (err) {
      console.error("Error fetching stats:", err);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchStatistics();
    }, []),
  );

  // ── PDF Export ────────────────────────────────────────────────────────────
  const handleGenerateReport = () => {
    if (Platform.OS !== "web" || !isPdfReady) {
      Alert.alert(
        "Not Ready",
        "PDF Generator is initializing or not supported.",
      );
      return;
    }
    const { jsPDF } = (window as any).jspdf;
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });
    const date = new Date().toLocaleDateString();
    const time = new Date().toLocaleTimeString();
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    const C = {
      amber: [245, 158, 11] as [number, number, number],
      dark: [17, 24, 39] as [number, number, number],
      white: [255, 255, 255] as [number, number, number],
      green: [5, 150, 105] as [number, number, number],
      blue: [37, 99, 235] as [number, number, number],
      purple: [124, 58, 237] as [number, number, number],
      bgLight: [249, 250, 251] as [number, number, number],
      red: [220, 38, 38] as [number, number, number],
    };

    // Header
    doc.setFillColor(...C.dark);
    doc.rect(0, 0, pageW, 60, "F");
    doc.setFillColor(...C.amber);
    doc.rect(0, 55, pageW, 5, "F");
    doc.setFontSize(26);
    doc.setTextColor(...C.white);
    doc.setFont("helvetica", "bold");
    doc.text("Cliftunes", 20, 26);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(209, 213, 219);
    doc.text("E-Commerce Analytics & Business Report", 20, 36);
    doc.setFontSize(8);
    doc.setTextColor(156, 163, 175);
    doc.text(`Generated: ${date} at ${time}`, 20, 49);
    doc.text("CONFIDENTIAL — INTERNAL USE ONLY", pageW - 20, 49, {
      align: "right",
    });

    let y = 76;

    // KPI tiles (Adjusted to include Refunds)
    const kpis = [
      {
        label: "Total Revenue",
        value: `PHP ${(stats.totalRevenue / 1000).toFixed(1)}k`, // Condensed for space
        color: C.green,
      },
      {
        label: "Capital Loss",
        value: `PHP ${(stats.totalRefunded / 1000).toFixed(1)}k`,
        color: C.red,
      },
      { label: "Total Orders", value: `${stats.totalOrders}`, color: C.blue },
      { label: "Customers", value: `${stats.totalCustomers}`, color: C.purple },
    ];
    const tW = (pageW - 28 - 9) / 4;
    kpis.forEach((k, i) => {
      const x = 14 + i * (tW + 3);
      doc.setFillColor(...k.color);
      doc.roundedRect(x, y, tW, 22, 3, 3, "F");
      doc.setTextColor(...C.white);
      doc.setFontSize(6.5);
      doc.setFont("helvetica", "normal");
      doc.text(k.label.toUpperCase(), x + tW / 2, y + 8, { align: "center" });
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(k.value, x + tW / 2, y + 17, { align: "center" });
    });
    y += 32;

    const sH = (title: string, pos: number) => {
      doc.setFillColor(...C.dark);
      doc.rect(14, pos, pageW - 28, 8, "F");
      doc.setFillColor(...C.amber);
      doc.rect(14, pos, 3, 8, "F");
      doc.setTextColor(...C.white);
      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.text(title.toUpperCase(), 21, pos + 5.5);
      return pos + 13;
    };
    const tbl = (opts: any) => {
      (doc as any).autoTable(opts);
      return (doc as any).lastAutoTable.finalY + 10;
    };
    const guard = (min: number) => {
      if (y > pageH - min) {
        doc.addPage();
        y = 18;
      }
    };

    const baseStyle = {
      theme: "grid",
      headStyles: {
        fillColor: C.dark,
        textColor: C.white,
        fontSize: 8,
        fontStyle: "bold",
      },
      bodyStyles: { fontSize: 8, textColor: C.dark },
      alternateRowStyles: { fillColor: C.bgLight },
      margin: { left: 14, right: 14 },
    };

    // 1. Financial
    y = sH("1. Financial Overview", y);
    y = tbl({
      ...baseStyle,
      startY: y,
      head: [["Metric", "Value"]],
      body: [
        [
          "Total Revenue (Completed Orders)",
          `PHP ${stats.totalRevenue.toLocaleString()}`,
        ],
        [
          "Refunded Amount (Capital Loss)",
          `PHP ${stats.totalRefunded.toLocaleString()}`, // Explicitly shows the loss here
        ],
        ["Total Orders", `${stats.totalOrders}`],
        ["Completed Orders", `${stats.completedOrders}`],
        ["Pending Orders", `${stats.pendingOrders}`],
        ["Returned/Refunded Orders", `${stats.returnedOrders}`],
        ["Cancelled Orders", `${stats.cancelledOrders}`],
        [
          "Completion Rate",
          `${stats.totalOrders > 0 ? ((stats.completedOrders / stats.totalOrders) * 100).toFixed(1) : 0}%`,
        ],
      ],
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 110 },
        1: { halign: "right" },
      },
      didParseCell: (d: any) => {
        // Highlight the refund row in red for the admin
        if (d.section === "body" && d.row.index === 1)
          d.cell.styles.textColor = C.red;
      },
    });

    // 2. Monthly Revenue
    guard(70);
    y = sH("2. Monthly Revenue (Last 6 Months)", y);
    y = tbl({
      ...baseStyle,
      startY: y,
      headStyles: {
        fillColor: C.blue,
        textColor: C.white,
        fontSize: 8,
        fontStyle: "bold",
      },
      head: [["Month", "Revenue", "% of Total"]],
      body: stats.monthlyRevenue.map((m) => [
        m.month,
        `PHP ${m.revenue.toLocaleString()}`,
        stats.totalRevenue > 0
          ? `${((m.revenue / stats.totalRevenue) * 100).toFixed(1)}%`
          : "0%",
      ]),
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } },
    });

    // 3. Best Sellers
    guard(70);
    y = sH("3. Top 5 Best-Selling Products", y);
    y = tbl({
      ...baseStyle,
      startY: y,
      headStyles: {
        fillColor: C.green,
        textColor: C.white,
        fontSize: 8,
        fontStyle: "bold",
      },
      head: [["Rank", "Product", "Units Sold", "Rating", "Reviews"]],
      body:
        stats.bestSellers.length > 0
          ? stats.bestSellers.map((p, i) => [
              `${i + 1}`,
              p.product_name,
              `${p.total_sold} units`,
              `${p.average_rating.toFixed(1)} / 5.0`,
              `${p.total_ratings}`,
            ])
          : [["—", "No sales data", "—", "—", "—"]],
      columnStyles: {
        0: { halign: "center", cellWidth: 14 },
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
      },
      didParseCell: (d: any) => {
        if (d.row.index === 0 && d.section === "body") {
          d.cell.styles.fillColor = [220, 252, 231];
          d.cell.styles.fontStyle = "bold";
        }
      },
    });

    // 4. Inventory
    guard(70);
    y = sH("4. Inventory Health", y);
    y = tbl({
      ...baseStyle,
      startY: y,
      headStyles: {
        fillColor: C.purple,
        textColor: C.white,
        fontSize: 8,
        fontStyle: "bold",
      },
      head: [["Metric", "Value"]],
      body: [
        ["Total Products Listed", `${stats.totalProducts}`],
        ["Total Stock Units", `${stats.totalStock.toLocaleString()}`],
        [
          "Lowest Stock Item",
          `${stats.lowestStockProduct} (${stats.lowestStockCount} units)`,
        ],
        [
          "Highest Stock Item",
          `${stats.highestStockProduct} (${stats.highestStockCount} units)`,
        ],
        ["Pending Shipments", `${stats.pendingOrders} orders`],
      ],
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 100 },
        1: { halign: "right" },
      },
      didParseCell: (d: any) => {
        if (d.section === "body" && d.row.index === 2)
          d.cell.styles.textColor = C.red;
      },
    });

    // 5. Customer & Ratings
    guard(70);
    y = sH("5. Customer & Product Ratings", y);
    y = tbl({
      ...baseStyle,
      startY: y,
      headStyles: {
        fillColor: C.amber,
        textColor: C.dark,
        fontSize: 8,
        fontStyle: "bold",
      },
      head: [["Metric", "Value"]],
      body: [
        ["Total Customers", `${stats.totalCustomers}`],
        ["Total Reviews", `${stats.totalReviews}`],
        ["Platform Avg. Rating", `${stats.avgRating.toFixed(2)} / 5.00`],
        ["Most Reviewed Product", stats.topReviewedProduct],
        [
          "Highest Rated Product",
          `${stats.highestRatedProduct} (${stats.highestRatedScore.toFixed(1)} / 5.0)`,
        ],
      ],
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 100 },
        1: { halign: "right" },
      },
    });

    // 6. Recent Orders
    guard(60);
    y = sH("6. Recent Orders (Last 5)", y);
    tbl({
      ...baseStyle,
      startY: y,
      head: [["Order ID", "Date", "Amount", "Status"]],
      body:
        stats.recentOrders.length > 0
          ? stats.recentOrders.map((o) => [
              `#${o.id.slice(-6).toUpperCase()}`,
              new Date(o.created_at).toLocaleDateString(),
              `PHP ${o.total_amount.toLocaleString()}`,
              o.status,
            ])
          : [["—", "—", "—", "No orders"]],
      columnStyles: { 2: { halign: "right" }, 3: { halign: "center" } },
    });

    // Footer
    const totalPages = doc.internal.pages.length - 1;
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFillColor(...C.dark);
      doc.rect(0, pageH - 11, pageW, 11, "F");
      doc.setFontSize(7);
      doc.setTextColor(...C.white);
      doc.text("Cliftunes — Confidential Business Report", 14, pageH - 4);
      doc.text(`Page ${i} of ${totalPages}`, pageW - 14, pageH - 4, {
        align: "right",
      });
      doc.text(date, pageW / 2, pageH - 4, { align: "center" });
    }
    doc.save(`Cliftunes_Report_${date.replace(/\//g, "-")}.pdf`);
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      <AdminSidebar
        activeTab="reports"
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentUser={currentUser}
      />

      <View className="flex-1 h-full">
        {/* Top Bar */}
        <View className="bg-white h-14 border-b border-gray-200 flex-row items-center justify-between px-4 shadow-sm">
          <View className="flex-row items-center gap-3">
            {!isDesktop && (
              <TouchableOpacity onPress={() => setIsSidebarOpen(true)}>
                <Feather name="menu" size={22} color="#374151" />
              </TouchableOpacity>
            )}
            <Text className="text-base font-bold text-gray-800">
              {isMobile ? "Analytics" : "Reports & Analytics"}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleGenerateReport}
            disabled={!isPdfReady}
            className={`${isPdfReady ? "bg-gray-900" : "bg-gray-300"} flex-row items-center px-3 py-2 rounded-xl gap-1.5`}
          >
            {isPdfReady ? (
              <Feather name="download" size={14} color="white" />
            ) : (
              <ActivityIndicator size="small" color="white" />
            )}
            <Text className="text-white font-bold text-sm">
              {isPdfReady ? (isMobile ? "PDF" : "Export PDF") : "Loading…"}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            padding: isMobile ? 12 : 20,
            paddingBottom: 60,
          }}
          showsVerticalScrollIndicator={false}
        >
          {loading ? (
            <View className="items-center justify-center mt-24">
              <ActivityIndicator size="large" color="#F59E0B" />
              <Text className="text-gray-400 text-sm mt-3">
                Loading analytics…
              </Text>
            </View>
          ) : (
            <View>
              {/* ── KPI Overview ── */}
              <SectionHeader title="Overview" icon="bar-chart-2" />
              <View className="flex-row flex-wrap gap-3">
                <StatCard
                  icon="dollar-sign"
                  iconBg="bg-green-100"
                  iconColor="#059669"
                  label="Revenue"
                  value={`₱${stats.totalRevenue.toLocaleString()}`}
                  sub="From completed orders"
                />

                {/* --- NEW: REFUND / CAPITAL LOSS CARD --- */}
                <StatCard
                  icon="trending-down"
                  iconBg="bg-red-100"
                  iconColor="#DC2626"
                  label="Refunds (Loss)"
                  value={`₱${stats.totalRefunded.toLocaleString()}`}
                  sub={`${stats.returnedOrders} items returned`}
                />

                <StatCard
                  icon="shopping-cart"
                  iconBg="bg-blue-100"
                  iconColor="#2563EB"
                  label="Orders"
                  value={`${stats.totalOrders}`}
                  sub={`${stats.completedOrders} done · ${stats.pendingOrders} pending`}
                />
                <StatCard
                  icon="users"
                  iconBg="bg-purple-100"
                  iconColor="#7C3AED"
                  label="Customers"
                  value={`${stats.totalCustomers}`}
                />
                <StatCard
                  icon="star"
                  iconBg="bg-amber-100"
                  iconColor="#F59E0B"
                  label="Avg. Rating"
                  value={`${stats.avgRating.toFixed(1)}/5`}
                  sub={`${stats.totalReviews} reviews`}
                />
              </View>

              {/* ── Product Spotlights ── */}
              <SectionHeader title="Product Spotlights" icon="award" />
              <View className="flex-row flex-wrap gap-3">
                {stats.bestSellers.length > 0 && (
                  <View className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex-1 min-w-[140px]">
                    <View className="flex-row items-center gap-2 mb-2">
                      <View className="p-1.5 bg-amber-400 rounded-lg">
                        <Feather name="trending-up" size={14} color="white" />
                      </View>
                      <Text className="text-amber-700 font-bold text-xs uppercase tracking-widest">
                        Best Seller
                      </Text>
                    </View>
                    <Text
                      className="text-lg font-extrabold text-gray-900"
                      numberOfLines={2}
                    >
                      {stats.bestSellers[0].product_name}
                    </Text>
                    <Text className="text-2xl font-bold text-amber-600 mt-1">
                      {stats.bestSellers[0].total_sold}
                      <Text className="text-sm text-gray-500 font-normal">
                        {" "}
                        units sold
                      </Text>
                    </Text>
                  </View>
                )}

                <View className="bg-green-50 border border-green-200 p-4 rounded-2xl flex-1 min-w-[140px]">
                  <View className="flex-row items-center gap-2 mb-2">
                    <View className="p-1.5 bg-green-500 rounded-lg">
                      <Feather name="star" size={14} color="white" />
                    </View>
                    <Text className="text-green-700 font-bold text-xs uppercase tracking-widest">
                      Highest Rated
                    </Text>
                  </View>
                  <Text
                    className="text-lg font-extrabold text-gray-900"
                    numberOfLines={2}
                  >
                    {stats.highestRatedProduct}
                  </Text>
                  <Text className="text-2xl font-bold text-green-600 mt-1">
                    {stats.highestRatedScore.toFixed(1)}
                    <Text className="text-sm text-gray-500 font-normal">
                      {" "}
                      / 5.0 stars
                    </Text>
                  </Text>
                </View>

                <View className="bg-blue-50 border border-blue-200 p-4 rounded-2xl flex-1 min-w-[140px]">
                  <View className="flex-row items-center gap-2 mb-2">
                    <View className="p-1.5 bg-blue-500 rounded-lg">
                      <Feather name="message-circle" size={14} color="white" />
                    </View>
                    <Text className="text-blue-700 font-bold text-xs uppercase tracking-widest">
                      Most Reviewed
                    </Text>
                  </View>
                  <Text
                    className="text-lg font-extrabold text-gray-900"
                    numberOfLines={2}
                  >
                    {stats.topReviewedProduct}
                  </Text>
                  <Text className="text-sm text-gray-500 mt-1">
                    Highest customer engagement
                  </Text>
                </View>
              </View>

              {/* ── Best Sellers – units sold only ── */}
              <SectionHeader title="Top 5 Best Sellers" icon="trending-up" />
              <View className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <View className="flex-row bg-gray-900 px-4 py-3">
                  <Text className="text-white font-bold text-sm w-8">#</Text>
                  <Text className="text-white font-bold text-sm flex-1">
                    Product
                  </Text>
                  <Text className="text-white font-bold text-sm w-28 text-right">
                    Units Sold
                  </Text>
                  <Text className="text-white font-bold text-sm w-16 text-right">
                    Rating
                  </Text>
                </View>

                {stats.bestSellers.length > 0 ? (
                  stats.bestSellers.map((p, i) => (
                    <View
                      key={i}
                      className={`flex-row px-4 py-4 items-center border-b border-gray-50 ${
                        i === 0
                          ? "bg-amber-50"
                          : i % 2 === 0
                            ? "bg-white"
                            : "bg-gray-50/40"
                      }`}
                    >
                      {/* Rank */}
                      <Text
                        className={`text-base font-bold w-8 ${i === 0 ? "text-amber-500" : "text-gray-400"}`}
                      >
                        {rankLabel(i)}
                      </Text>

                      {/* Name */}
                      <Text
                        className={`text-base flex-1 pr-3 ${i === 0 ? "font-bold text-gray-900" : "text-gray-700"}`}
                        numberOfLines={isMobile ? 2 : 1}
                      >
                        {p.product_name}
                      </Text>

                      {/* Units sold badge */}
                      <View className="w-28 items-end">
                        <View
                          className={`px-3 py-1 rounded-full ${i === 0 ? "bg-amber-100" : "bg-gray-100"}`}
                        >
                          <Text
                            className={`text-xs font-bold ${i === 0 ? "text-amber-700" : "text-gray-600"}`}
                          >
                            {p.total_sold} sold
                          </Text>
                        </View>
                      </View>

                      {/* Rating */}
                      <View className="w-16 flex-row justify-end items-center gap-1">
                        <Feather name="star" size={12} color="#F59E0B" />
                        <Text className="text-xs font-semibold text-gray-600">
                          {p.average_rating.toFixed(1)}
                        </Text>
                      </View>
                    </View>
                  ))
                ) : (
                  <View className="p-10 items-center">
                    <Feather name="inbox" size={30} color="#D1D5DB" />
                    <Text className="text-gray-400 text-base mt-2">
                      No sales data yet.
                    </Text>
                  </View>
                )}
              </View>

              {/* ── Monthly Revenue Bar Chart ── */}
              <SectionHeader title="Monthly Revenue" icon="activity" />
              <View className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                {(() => {
                  const maxRev = Math.max(
                    ...stats.monthlyRevenue.map((m) => m.revenue),
                    1,
                  );
                  const peak = stats.monthlyRevenue.reduce(
                    (b, m) => (m.revenue > b.revenue ? m : b),
                    { month: "N/A", revenue: 0 },
                  );
                  return (
                    <>
                      <View className="flex-row items-end gap-2 h-24 mb-2">
                        {stats.monthlyRevenue.map((m, i) => {
                          const h = Math.max((m.revenue / maxRev) * 88, 3);
                          const hi = m.revenue === maxRev && m.revenue > 0;
                          return (
                            <View
                              key={i}
                              className="flex-1 items-center justify-end"
                            >
                              {hi && (
                                <Text
                                  className="text-[11px] text-amber-600 font-semibold mb-1"
                                  numberOfLines={1}
                                >
                                  ₱{(m.revenue / 1000).toFixed(0)}k
                                </Text>
                              )}
                              <View
                                style={{
                                  height: h,
                                  borderRadius: 4,
                                  backgroundColor: hi ? "#F59E0B" : "#E5E7EB",
                                }}
                                className="w-full"
                              />
                            </View>
                          );
                        })}
                      </View>
                      <View className="flex-row gap-2">
                        {stats.monthlyRevenue.map((m, i) => (
                          <View key={i} className="flex-1 items-center">
                            <Text
                              className="text-xs text-gray-400 text-center"
                              numberOfLines={1}
                            >
                              {m.month}
                            </Text>
                          </View>
                        ))}
                      </View>
                      <Text className="text-sm text-gray-400 mt-3">
                        Peak:{" "}
                        <Text className="text-amber-600 font-semibold">
                          {peak.month}
                        </Text>
                        {peak.revenue > 0
                          ? ` — ₱${peak.revenue.toLocaleString()}`
                          : ""}
                      </Text>
                    </>
                  );
                })()}
              </View>

              {/* ── Inventory ── */}
              <SectionHeader title="Inventory & Operations" icon="package" />
              <View className="flex-row flex-wrap gap-3">
                <View className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex-1 min-w-[200px]">
                  <View className="flex-row items-center gap-2 mb-4">
                    <View className="p-1.5 bg-purple-100 rounded-lg">
                      <Feather name="layers" size={15} color="#7C3AED" />
                    </View>
                    <Text className="text-gray-500 font-semibold uppercase text-xs tracking-widest">
                      Stock Overview
                    </Text>
                  </View>
                  {[
                    {
                      label: "Total Products",
                      value: `${stats.totalProducts}`,
                      color: "text-gray-900",
                    },
                    {
                      label: "Total Stock",
                      value: `${stats.totalStock.toLocaleString()} units`,
                      color: "text-gray-900",
                    },
                    {
                      label: "Lowest Stock",
                      value: `${stats.lowestStockProduct} (${stats.lowestStockCount})`,
                      color: "text-red-500",
                    },
                    {
                      label: "Highest Stock",
                      value: `${stats.highestStockProduct} (${stats.highestStockCount})`,
                      color: "text-green-600",
                    },
                  ].map((row, i) => (
                    <View
                      key={i}
                      className="flex-row justify-between items-start py-2 border-b border-gray-50"
                    >
                      <Text className="text-gray-400 text-sm flex-shrink-0 mr-2">
                        {row.label}
                      </Text>
                      <Text
                        className={`font-semibold text-sm ${row.color} text-right`}
                        numberOfLines={1}
                        style={{ maxWidth: 150 }}
                      >
                        {row.value}
                      </Text>
                    </View>
                  ))}
                </View>

                <View className="gap-3 flex-1 min-w-[110px]">
                  <View className="bg-orange-50 border border-orange-100 p-5 rounded-2xl flex-1 justify-center">
                    <Text className="text-orange-400 text-xs font-bold uppercase mb-1">
                      Pending
                    </Text>
                    <Text className="text-3xl font-extrabold text-orange-600">
                      {stats.pendingOrders}
                    </Text>
                    <Text className="text-xs text-orange-400">
                      Needs action
                    </Text>
                  </View>
                  <View className="bg-red-50 border border-red-100 p-5 rounded-2xl flex-1 justify-center">
                    <Text className="text-red-400 text-xs font-bold uppercase mb-1">
                      Cancelled
                    </Text>
                    <Text className="text-3xl font-extrabold text-red-600">
                      {stats.cancelledOrders}
                    </Text>
                    <Text className="text-xs text-red-400">This period</Text>
                  </View>
                </View>
              </View>

              {/* ── Recent Orders ── */}
              <SectionHeader title="Recent Orders" icon="clock" />
              <View className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <View className="flex-row bg-gray-900 px-4 py-3">
                  <Text className="text-white font-bold text-sm w-24">
                    Order ID
                  </Text>
                  <Text className="text-white font-bold text-sm flex-1">
                    Date
                  </Text>
                  <Text className="text-white font-bold text-sm w-28 text-right">
                    Amount
                  </Text>
                  {!isMobile && (
                    <Text className="text-white font-bold text-sm w-24 text-right">
                      Status
                    </Text>
                  )}
                </View>

                {stats.recentOrders.length > 0 ? (
                  stats.recentOrders.map((o, i) => {
                    const sc = statusStyle(o.status);
                    return (
                      <View
                        key={i}
                        className={`px-4 py-4 border-b border-gray-50 ${i % 2 === 0 ? "bg-white" : "bg-gray-50/40"}`}
                      >
                        <View className="flex-row items-center">
                          <Text className="text-sm font-mono font-semibold text-gray-600 w-24">
                            #{o.id.slice(-6).toUpperCase()}
                          </Text>
                          <Text className="text-sm text-gray-400 flex-1">
                            {new Date(o.created_at).toLocaleDateString()}
                          </Text>
                          <Text className="text-sm font-bold text-gray-800 w-28 text-right">
                            ₱{o.total_amount.toLocaleString()}
                          </Text>
                          {!isMobile && (
                            <View className="w-24 items-end">
                              <View
                                className={`${sc.bg} px-3 py-1 rounded-full`}
                              >
                                <Text
                                  className={`${sc.text} text-xs font-semibold`}
                                >
                                  {o.status}
                                </Text>
                              </View>
                            </View>
                          )}
                        </View>
                        {isMobile && (
                          <View className="mt-2">
                            <View
                              className={`${sc.bg} self-start px-3 py-1 rounded-full`}
                            >
                              <Text
                                className={`${sc.text} text-xs font-semibold`}
                              >
                                {o.status}
                              </Text>
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })
                ) : (
                  <View className="p-10 items-center">
                    <Feather name="inbox" size={30} color="#D1D5DB" />
                    <Text className="text-gray-400 text-base mt-2">
                      No recent orders.
                    </Text>
                  </View>
                )}
              </View>

              {/* ── Customer Insights ── */}
              <SectionHeader title="Customer Insights" icon="users" />
              <View className="flex-row flex-wrap gap-3 mb-4">
                <View className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex-1 min-w-[200px]">
                  <View className="flex-row items-center gap-2 mb-4">
                    <View className="p-1.5 bg-amber-100 rounded-lg">
                      <Feather name="star" size={15} color="#F59E0B" />
                    </View>
                    <Text className="text-gray-500 font-semibold uppercase text-xs tracking-widest">
                      Ratings
                    </Text>
                  </View>
                  {[
                    {
                      label: "Platform Avg.",
                      value: `${stats.avgRating.toFixed(2)} / 5.00`,
                    },
                    { label: "Total Reviews", value: `${stats.totalReviews}` },
                    { label: "Most Reviewed", value: stats.topReviewedProduct },
                    {
                      label: "Highest Rated",
                      value: `${stats.highestRatedProduct} (${stats.highestRatedScore.toFixed(1)} / 5.0)`,
                    },
                  ].map((row, i) => (
                    <View
                      key={i}
                      className="flex-row justify-between items-start py-2 border-b border-gray-50"
                    >
                      <Text className="text-gray-400 text-sm flex-shrink-0 mr-2">
                        {row.label}
                      </Text>
                      <Text
                        className="font-semibold text-sm text-gray-900 text-right"
                        numberOfLines={1}
                        style={{ maxWidth: 150 }}
                      >
                        {row.value}
                      </Text>
                    </View>
                  ))}
                </View>

                <View className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex-1 min-w-[110px] justify-center items-center">
                  <Text className="text-5xl font-extrabold text-gray-900">
                    {stats.totalCustomers}
                  </Text>
                  <Text className="text-gray-400 text-xs mt-2 uppercase tracking-widest text-center">
                    Total Customers
                  </Text>
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}
