import SearchBar from "@/components/searchbar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { supabase } from "../../lib/supabase";

const CATEGORY_PILLS = [
  "All",
  "Acoustic Guitar",
  "Electric Guitar",
  "Bass Guitar",
  "Ukulele",
  "Drums",
  "Piano",
];

export default function ProductsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  // 2. Add Refreshing State
  const [refreshing, setRefreshing] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState(
    (params.category as string) || "All",
  );
  const [searchText, setSearchText] = useState("");

  const pillsScrollRef = useRef<ScrollView>(null);

  useFocusEffect(
    useCallback(() => {
      fetchProducts();
    }, [selectedCategory]),
  );

  // 3. Modify fetchProducts to handle refresh state
  const fetchProducts = async (isRefreshing = false) => {
    // Only show full loading spinner if NOT refreshing
    if (!isRefreshing) setLoading(true);

    try {
      let query = supabase
        .from("products")
        .select("*, inventory(stock_quantity)")
        .eq("is_active", true);

      if (selectedCategory !== "All") {
        query = query.ilike("category", selectedCategory);
      }

      const { data, error } = await query;

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error("Error loading products:", error);
    } finally {
      setLoading(false);
    }
  };

  // 4. Create onRefresh Handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProducts(true);
    setRefreshing(false);
  }, [selectedCategory]); // Include dependencies if needed

  const filteredProducts = products.filter((product) =>
    product.product_name.toLowerCase().includes(searchText.toLowerCase()),
  );

  const handleBack = () => router.back();

  React.useEffect(() => {
    const index = CATEGORY_PILLS.findIndex((cat) => cat === selectedCategory);
    if (index >= 0 && pillsScrollRef.current) {
      const pillWidth = 100;
      const scrollX = index * pillWidth - 150;
      pillsScrollRef.current.scrollTo({
        x: Math.max(0, scrollX),
        animated: true,
      });
    }
  }, [selectedCategory]);

  return (
    <View className="flex-1 bg-[#F5F5F5]">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* HEADER */}
      <View className="bg-white w-full border-b border-gray-200 pt-[50px] pb-2">
        <TouchableOpacity
          onPress={handleBack}
          className="absolute left-4 top-[55px] z-10"
        >
          <MaterialCommunityIcons
            name="chevron-left"
            size={30}
            color="#1a1a1a"
          />
        </TouchableOpacity>

        <Text className="text-xl font-extrabold text-[#2E2F2A] text-center">
          SHOP
        </Text>

        <View className="mt-4 px-4">
          <SearchBar value={searchText} onChangeText={setSearchText} />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-4"
          ref={pillsScrollRef}
          contentContainerStyle={{
            paddingHorizontal: 16,
            gap: 8,
            paddingBottom: 12,
          }}
        >
          {CATEGORY_PILLS.map((category) => (
            <TouchableOpacity
              key={category}
              onPress={() => setSelectedCategory(category)}
              className={`py-2 px-5 rounded-full border ${
                selectedCategory === category
                  ? "border-[#FF9500] bg-[#FFF4E5]"
                  : "border-gray-300 bg-white"
              }`}
            >
              <Text
                className={`text-sm font-semibold ${
                  selectedCategory === category
                    ? "text-[#FF9500]"
                    : "text-gray-700"
                }`}
              >
                {category}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* PRODUCT LIST */}
      <ScrollView
        className="flex-1"
        // 5. Attach RefreshControl
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#FF9500"]}
            tintColor="#FF9500"
          />
        }
      >
        <View className="flex-row flex-wrap justify-between px-4 mt-4">
          {loading ? (
            <ActivityIndicator
              size="large"
              color="#FF9500"
              className="w-full mt-20"
            />
          ) : filteredProducts.length > 0 ? (
            filteredProducts.map((product) => {
              const stock = product.inventory?.[0]?.stock_quantity || 0;
              const isOutOfStock = stock <= 0;

              return (
                <TouchableOpacity
                  key={product.product_id}
                  disabled={isOutOfStock}
                  className={`w-[48%] mb-6 bg-white rounded-xl overflow-hidden shadow-sm border border-gray-100 ${isOutOfStock ? "opacity-70" : ""}`}
                  onPress={() =>
                    router.push({
                      pathname: "/Client_side/products_detail",
                      params: {
                        id: product.product_id,
                        name: product.product_name,
                        price: product.price,
                        imageUrl: product.image_url,
                        description: product.description,
                        discount: product.discount_percent,
                      },
                    })
                  }
                >
                  {/* Image */}
                  <View className="h-40 w-full bg-white justify-center items-center relative">
                    <Image
                      source={{
                        uri:
                          product.image_url ||
                          "https://via.placeholder.com/150",
                      }}
                      className="w-full h-full"
                      resizeMode="cover"
                    />
                    {/* OUT OF STOCK OVERLAY (RED) */}
                    {isOutOfStock && (
                      <View className="absolute inset-0 bg-red-600/80 justify-center items-center z-20">
                        <Text className="text-white font-extrabold text-sm tracking-widest border-2 border-white px-2 py-1">
                          OUT OF STOCK
                        </Text>
                      </View>
                    )}

                    {!isOutOfStock && product.discount_percent > 0 && (
                      <View className="absolute top-2 right-2 bg-red-500 px-2 py-1 rounded-md z-10">
                        <Text className="text-white text-xs font-bold">
                          -{product.discount_percent}%
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Info */}
                  <View className="p-3">
                    <Text className="text-xs text-gray-400 mb-1 uppercase font-bold tracking-tighter">
                      {product.category || "Music"}
                    </Text>
                    <Text
                      className="text-sm text-gray-900 font-medium mb-2 leading-4 h-10"
                      numberOfLines={2}
                    >
                      {product.product_name}
                    </Text>

                    <View className="flex-row items-center flex-wrap">
                      {product.discount_percent > 0 ? (
                        <>
                          <Text className="text-xs text-gray-400 line-through mr-2">
                            ₱{product.price.toLocaleString()}
                          </Text>
                          <Text className="text-base font-extrabold text-red-600">
                            ₱
                            {(
                              product.price *
                              (1 - product.discount_percent / 100)
                            ).toLocaleString(undefined, {
                              maximumFractionDigits: 0,
                            })}
                          </Text>
                        </>
                      ) : (
                        <Text className="text-base font-extrabold text-[#FF9500]">
                          ₱{product.price.toLocaleString()}
                        </Text>
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <View className="w-full items-center justify-center py-20">
              <MaterialCommunityIcons
                name="guitar-pick"
                size={64}
                color="#ccc"
              />
              <Text className="text-lg font-bold text-gray-400 mt-4">
                No products found
              </Text>
              <Text className="text-sm text-gray-400">
                Try selecting a different category.
              </Text>
            </View>
          )}
        </View>
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
