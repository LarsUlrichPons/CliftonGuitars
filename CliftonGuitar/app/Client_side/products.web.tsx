import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

// --- CONSTANTS ---
const CATEGORIES = [
  {
    id: "acoustic",
    label: "Acoustic Guitar",
    name: "Acoustic Guitar",
    image: require("@/assets/images/catalog_web/acoustic.png"),
  },
  {
    id: "electric",
    label: "Electric Guitar",
    name: "Electric Guitar",
    image: require("@/assets/images/catalog_web/electric_guitar-removebg-preview.png"),
  },
  {
    id: "bass",
    label: "Bass Guitar",
    name: "Bass Guitar",
    image: require("@/assets/images/catalog_web/bass_guitar-removebg-preview.png"),
  },
  {
    id: "ukulele",
    label: "Ukulele",
    name: "Ukulele",
    image: require("@/assets/images/catalog_web/ukulele-removebg-preview.png"),
  },
  {
    id: "drums",
    label: "Drums",
    name: "Drums",
    image: require("@/assets/images/catalog_web/drums-removebg-preview.png"),
  },
  {
    id: "piano",
    label: "Piano",
    name: "Piano",
    image: require("@/assets/images/catalog_web/piano-removebg-preview.png"),
  },
];

const SORT_OPTIONS = [
  { label: "Best Selling", value: "bestselling" },
  { label: "Title: A-Z", value: "title_asc" },
  { label: "Title: Z-A", value: "title_desc" },
  { label: "Date: New-Old", value: "newest" },
  { label: "Date: Old-New", value: "oldest" },
  { label: "Price: Low-High", value: "price_asc" },
  { label: "Price: High-Low", value: "price_desc" },
];

// --- HELPER: RENDER STARS ---
const renderStars = (rating: number) => {
  const stars = [];
  for (let i = 1; i <= 5; i++) {
    const name = i <= Math.round(rating) ? "star" : "star-outline";
    const color = i <= Math.round(rating) ? "#FF9500" : "#555";
    stars.push(<Ionicons key={i} name={name} size={12} color={color} />);
  }
  return <View className="flex-row gap-0.5">{stars}</View>;
};

export default function WebProductsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { width } = useWindowDimensions();

  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    (params.category as string) || "All",
  );

  const [isSortOpen, setIsSortOpen] = useState(false);
  const [sortBy, setSortBy] = useState("bestselling");
  const [hoveredIcon, setHoveredIcon] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  // --- FETCH PRODUCTS (Includes Inventory & Ratings) ---
  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);

      // 1. Base Query (Fetch inventory for Stock check)
      let query = supabase
        .from("products")
        .select("*, inventory(stock_quantity)")
        .eq("is_active", true);

      // Apply Category Filter
      if (selectedCategory !== "All") {
        query = query.ilike("category", `%${selectedCategory}%`);
      }

      // Apply Sorting Logic
      switch (sortBy) {
        case "title_asc":
          query = query.order("product_name", { ascending: true });
          break;
        case "title_desc":
          query = query.order("product_name", { ascending: false });
          break;
        case "oldest":
          query = query.order("date_added", { ascending: true });
          break;
        case "price_asc":
          query = query.order("price", { ascending: true });
          break;
        case "price_desc":
          query = query.order("price", { ascending: false });
          break;
        case "bestselling":
          query = query.order("average_rating", { ascending: false });
          break;
        case "newest":
        default:
          query = query.order("date_added", { ascending: false });
          break;
      }

      const { data: productsData, error: productsError } = await query;

      if (productsError) {
        console.error("Error fetching products:", productsError);
        setLoading(false);
        return;
      }

      if (!productsData || productsData.length === 0) {
        setProducts([]);
        setLoading(false);
        return;
      }

      // 2. Fetch Ratings
      const productIds = productsData.map((p) => p.product_id);

      const { data: ratingsData, error: ratingsError } = await supabase
        .from("product_ratings")
        .select("product_id, rating")
        .in("product_id", productIds);

      if (ratingsError) {
        console.error("Error fetching ratings:", ratingsError);
        setProducts(productsData);
      } else {
        // 3. Merge Ratings into Products
        const productsWithRatings = productsData.map((product) => {
          const productRatings = ratingsData.filter(
            (r) => r.product_id === product.product_id,
          );
          const total = productRatings.length;
          const sum = productRatings.reduce(
            (acc, curr) => acc + curr.rating,
            0,
          );
          const avg = total > 0 ? sum / total : 0;

          return {
            ...product,
            rating: avg,
            reviews_count: total,
          };
        });

        if (sortBy === "bestselling") {
          productsWithRatings.sort((a, b) => b.rating - a.rating);
        }

        setProducts(productsWithRatings);
      }

      setLoading(false);
    };

    fetchProducts();
  }, [selectedCategory, sortBy]);

  const handleCategoryPress = (catName: string) => {
    if (selectedCategory === catName) setSelectedCategory("All");
    else setSelectedCategory(catName);
  };

  const handleSortSelect = (value: string) => {
    setSortBy(value);
    setIsSortOpen(false);
  };

  const renderCategoryItem = (cat: any) => {
    const isActive = selectedCategory === cat.name;
    return (
      <TouchableOpacity
        key={cat.id}
        activeOpacity={0.8}
        onPress={() => handleCategoryPress(cat.name)}
        className="items-center group"
      >
        <View
          className={`h-40 w-24 justify-end items-center mb-3 transition-transform duration-300 ${
            isActive ? "scale-110 opacity-100" : "opacity-70 hover:opacity-100"
          }`}
        >
          <Image
            source={cat.image}
            className="w-full h-full"
            resizeMode="contain"
            style={{ width: 200, height: 200 }}
          />
        </View>
        <Text
          className={`text-xs font-bold tracking-wide text-center transition-colors duration-300 ${
            isActive ? "text-[#FF9500]" : "text-white"
          }`}
        >
          {cat.label}
        </Text>
      </TouchableOpacity>
    );
  };

  const isSmallMobile = width < 640;

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />

      <ScrollView className="flex-1 pt-20" showsVerticalScrollIndicator={false}>
        {/* --- 1. CATEGORY SELECTION --- */}
        <View className="w-full bg-[#1A1A1A] border-b border-white/5 pb-12 pt-[85px]">
          {isSmallMobile ? (
            <View>
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                className="w-full"
                onScroll={(e) => {
                  const contentOffset = e.nativeEvent.contentOffset.x;
                  const currentIndex = Math.round(contentOffset / width);
                  setActiveSlide(currentIndex);
                }}
                scrollEventThrottle={16}
              >
                {/* Slide 1 */}
                <View
                  style={{ width }}
                  className="flex-row justify-center items-center gap-6"
                >
                  {CATEGORIES.slice(0, 3).map((cat) => renderCategoryItem(cat))}
                </View>
                {/* Slide 2 */}
                <View
                  style={{ width }}
                  className="flex-row justify-center items-center gap-6"
                >
                  {CATEGORIES.slice(3, 6).map((cat) => renderCategoryItem(cat))}
                </View>
              </ScrollView>

              {/* Pagination Dots */}
              <View className="flex-row justify-center items-center gap-2 mt-8">
                <View
                  className={`w-1.5 h-1.5 rounded-full ${activeSlide === 0 ? "bg-[#FF9500]" : "bg-white/20"}`}
                />
                <View
                  className={`w-1.5 h-1.5 rounded-full ${activeSlide === 1 ? "bg-[#FF9500]" : "bg-white/20"}`}
                />
              </View>
            </View>
          ) : (
            <View className="max-w-7xl mx-auto w-full flex-row flex-wrap justify-center gap-16 sm:gap-16 md:gap-32 lg:gap-24 px-4">
              {CATEGORIES.map((cat) => renderCategoryItem(cat))}
            </View>
          )}
        </View>

        {/* --- 2. TITLE & SORT BAR --- */}
        <View
          className="max-w-7xl mx-auto w-full px-4 md:px-8 pt-12 md:pt-16 pb-8 md:pb-12 flex-col md:flex-row justify-between items-start md:items-end gap-6 md:gap-0"
          style={{ zIndex: 50 }}
        >
          <View>
            <Text className="text-white text-2xl sm:text-3xl md:text-4xl font-bold uppercase tracking-widest mb-1 md:mb-2">
              {selectedCategory === "All" ? "ALL PRODUCTS" : selectedCategory}
            </Text>
            <Text className="text-gray-400 text-xs sm:text-sm">
              {products.length} Items Found
            </Text>
          </View>

          {/* Sort Dropdown */}
          <View className="relative w-full md:w-auto">
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setIsSortOpen(!isSortOpen)}
              className="bg-white px-4 py-2.5 rounded flex-row items-center justify-between md:justify-start gap-3 shadow-lg"
            >
              <Text className="text-black text-xs sm:text-sm font-bold uppercase">
                {SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ||
                  "Sort By"}
              </Text>
              <Ionicons
                name={isSortOpen ? "chevron-up" : "chevron-down"}
                size={16}
                color="black"
              />
            </TouchableOpacity>

            {isSortOpen && (
              <View
                className="absolute top-full left-0 md:right-0 md:left-auto mt-2 w-full md:w-48 bg-[#222] rounded-lg shadow-xl border border-white/10 overflow-hidden"
                style={{ zIndex: 1000 }}
              >
                {SORT_OPTIONS.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    onPress={() => handleSortSelect(option.value)}
                    className={`px-4 py-3 border-b border-white/5 ${
                      sortBy === option.value
                        ? "bg-[#FF9500]/20"
                        : "hover:bg-white/5"
                    }`}
                  >
                    <Text
                      className={`text-sm ${
                        sortBy === option.value
                          ? "text-[#FF9500] font-bold"
                          : "text-white"
                      }`}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* --- 3. PRODUCT GRID --- */}
        <View className="max-w-7xl mx-auto w-full px-4 md:px-8 pb-48 min-h-[500px]">
          {loading ? (
            <ActivityIndicator size="large" color="#FF9500" className="mt-20" />
          ) : products.length === 0 ? (
            <View className="items-center mt-20 opacity-70">
              <Ionicons name="musical-notes-outline" size={64} color="#333" />
              <Text className="text-gray-500 text-center mt-4 text-lg">
                No products found.
              </Text>
              <TouchableOpacity
                onPress={() => setSelectedCategory("All")}
                className="mt-4"
              >
                <Text className="text-[#FF9500] font-bold uppercase tracking-wide">
                  View All Products
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View className="flex-row flex-wrap gap-4 md:gap-6 lg:gap-8 justify-center">
              {products.map((item) => {
                const stock = item.inventory?.[0]?.stock_quantity || 0;
                const isOutOfStock = stock <= 0;
                const discountPercent = item.discount_percent || 0;
                const hasDiscount = discountPercent > 0;

                return (
                  <TouchableOpacity
                    key={item.product_id}
                    activeOpacity={0.9}
                    //disabled={isOutOfStock}
                    onPress={() =>
                      router.push({
                        pathname: "/Client_side/products_detail",
                        params: {
                          id: item.product_id,
                          name: item.product_name,
                          price: item.price,
                          imageUrl: item.image_url,
                          description: item.description,
                          discount: item.discount_percent,
                        },
                      })
                    }
                    className={`bg-[#1A1A1A] w-[calc(100%-16px)] sm:w-[calc(50%-24px)] md:w-[240px] lg:w-[280px] rounded-lg overflow-hidden border border-white/5 hover:border-[#FF9500]/50 transition-colors shadow-lg relative group`}
                  >
                    {/* Image Container */}
                    <View className="h-[200px] sm:h-[240px] md:h-[280px] w-full bg-[#111] justify-center items-center relative">
                      <Image
                        source={{
                          uri:
                            item.image_url || "https://via.placeholder.com/150",
                        }}
                        className={`w-full h-full transition-transform duration-500 ${isOutOfStock ? "opacity-50" : "group-hover:scale-105"}`}
                        resizeMode="contain"
                      />

                      {/* --- VISUAL: PREMIUM OUT OF STOCK OVERLAY --- */}
                      {isOutOfStock && (
                        <View className="absolute inset-0 z-20 justify-center items-center bg-black/70">
                          <View className="border border-white/40 px-5 py-3 backdrop-blur-md">
                            <Text className="text-white font-light text-xs tracking-[0.3em] uppercase">
                              Out of Stock
                            </Text>
                          </View>
                        </View>
                      )}

                      {/* --- VISUAL: PREMIUM SALE BADGE --- */}
                      {!isOutOfStock && hasDiscount && (
                        <View className="absolute top-0 right-0 z-10">
                          <View className="bg-[#FF9500] px-3 py-1.5 rounded-bl-lg shadow-md">
                            <Text className="text-[#121212] font-extrabold text-[11px] tracking-wider uppercase">
                              Save {discountPercent}%
                            </Text>
                          </View>
                        </View>
                      )}
                    </View>

                    <View className="p-5">
                      <Text
                        className="text-white text-sm font-bold leading-5 mb-2 h-10"
                        numberOfLines={2}
                      >
                        {item.product_name}
                      </Text>

                      {/* Rating */}
                      <View className="flex-row items-center gap-2 mb-3">
                        {renderStars(item.rating || 0)}
                        <Text className="text-gray-500 text-[10px]">
                          ({item.reviews_count || 0})
                        </Text>
                      </View>

                      {/* --- VISUAL: PREMIUM PRICE DISPLAY --- */}
                      <View className="flex-row items-baseline gap-2">
                        {hasDiscount ? (
                          <>
                            <Text className="text-[#FF9500] text-lg font-extrabold">
                              ₱
                              {(
                                item.price *
                                (1 - discountPercent / 100)
                              ).toLocaleString(undefined, {
                                maximumFractionDigits: 0,
                              })}
                            </Text>
                            <Text className="text-gray-600 text-xs line-through font-medium">
                              ₱{item.price.toLocaleString()}
                            </Text>
                          </>
                        ) : (
                          <Text className="text-[#FF9500] text-lg font-bold">
                            ₱{item.price.toLocaleString()}
                          </Text>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
