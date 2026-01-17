import Categories from "@/components/Categories";
import BestSellerDropdown from "@/components/DropDown";
import SearchBar from "@/components/searchbar";
import { useFocusEffect, useRouter } from "expo-router";
// 1. Import RefreshControl
import { ScrollView, Text, View, TouchableOpacity, Image, ActivityIndicator, RefreshControl } from "react-native";
import { useCallback, useState, useEffect } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";

export default function HomeScreen() {
  const router = useRouter();
  
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [sortBy, setSortBy] = useState("Best Seller");

  // 2. Add Refreshing State
  const [refreshing, setRefreshing] = useState(false);

  const handleCategoryPress = (category: string) => {
    router.push({
      pathname: "/Client_side/products",
      params: { category },
    });
  };

  useEffect(() => {
    fetchProducts();
  }, [sortBy]);

  useFocusEffect(
    useCallback(() => {
      fetchProducts();
    }, [])
  );

  const fetchProducts = async () => {
    // Only show big loading spinner if we have NO data yet
    // This prevents the big spinner from showing when we are just "refreshing"
    if (products.length === 0) setLoading(true);

    try {
      let query = supabase
        .from('products')
        .select('*, inventory(stock_quantity)')
        .eq('is_active', true);

      switch (sortBy) {
        case "Newest":
          query = query.order('date_added', { ascending: false });
          break;
        case "Price: Low to High":
          query = query.order('price', { ascending: true });
          break;
        case "Price: High to Low":
          query = query.order('price', { ascending: false });
          break;
        case "Best Seller":
          query = query.order('average_rating',{ascending: false});
          break;
        default:
          query = query.order('product_id', { ascending: true });
          break;
      }

      const { data, error } = await query.limit(8);

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error("Error loading products:", error);
    } finally {
      setLoading(false);
    }
  };

  // 3. Create onRefresh Handler
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProducts(); // Wait for data to reload
    setRefreshing(false);  // Stop the spinner
  };

  const filteredProducts = products.filter((product) => 
    product.product_name.toLowerCase().includes(searchText.toLowerCase())
  );

  return (
    <ScrollView 
      className="flex-1 bg-white"
      // 4. Attach RefreshControl Component
      refreshControl={
        <RefreshControl 
          refreshing={refreshing} 
          onRefresh={onRefresh}
          colors={['#FF9500']} // Android spinner color (Matches your theme)
          tintColor="#FF9500"  // iOS spinner color
        />
      }
    >
      {/* Header Section */}
      <View className="bg-[#2E2F2A] pt-16 pb-6 px-4">
        <Text className="text-white text-3xl font-extrabold leading-tight">
          NO FRILLS{"\n"}JUST TONE
        </Text>
        <View className="mt-4">
          <SearchBar value={searchText} onChangeText={setSearchText} />
        </View>
      </View>

      {/* Catalog Section - UPPER */}
      <Text className="text-4xl font-extrabold text-center mt-6 text-[#1a1a1a]">
        CATALOG
      </Text>

      {/* Categories */}
      <Categories onCategoryPress={handleCategoryPress} />

      {/* Featured Products Section - BELOW */}
      <View className="mt-8 px-4">
        
        <View className="flex-row justify-between items-center mb-0">
          <Text className="text-2xl font-extrabold text-[#1a1a1a]">
            FEATURED PRODUCTS
          </Text> 
        </View>
        
        <View className="mt-5 z-10">
          <BestSellerDropdown onSelect={(option) => setSortBy(option)} />
        </View>

        {loading && products.length === 0 ? (
          <ActivityIndicator size="large" color="#FF9500" className="w-full mt-8" />
        ) : filteredProducts.length > 0 ? (
          <View className="flex-row flex-wrap justify-between mt-4">
            {filteredProducts.map((product) => {
              const stock = product.inventory?.[0]?.stock_quantity || 0;
              const isOutOfStock = stock <= 0;

              return (
                <TouchableOpacity
                  key={product.product_id}
                  disabled={isOutOfStock}
                  className={`w-[48%] mb-6 bg-white rounded-xl overflow-hidden shadow-sm border border-gray-100 ${isOutOfStock ? 'opacity-70' : ''}`}
                  onPress={() => router.push({
                    pathname: "/Client_side/products_detail",
                    params: { 
                      id: product.product_id,
                      name: product.product_name,
                      price: product.price,
                      imageUrl: product.image_url,
                      description: product.description,
                      discount: product.discount_percent
                    }
                  })}
                >
                  {/* Image */}
                  <View className="h-40 w-full bg-white justify-center items-center relative">
                    <Image
                      source={{ uri: product.image_url || 'https://via.placeholder.com/150' }}
                      className="w-full h-full"
                      resizeMode="cover"
                      fadeDuration={0} // Makes scrolling snappier
                    />
                    {isOutOfStock && (
                      <View className="absolute inset-0 bg-red-600/80 justify-center items-center z-20">
                        <Text className="text-white font-extrabold text-sm tracking-widest border-2 border-white px-2 py-1">
                          OUT OF STOCK
                        </Text>
                      </View>
                    )}

                    {!isOutOfStock && product.discount_percent > 0 && (
                      <View className="absolute top-2 right-2 bg-red-500 px-2 py-1 rounded-md z-10">
                        <Text className="text-white text-xs font-bold">-{product.discount_percent}%</Text>
                      </View>
                    )}
                  </View>

                  {/* Info */}
                  <View className="p-3">
                    <Text className="text-xs text-gray-400 mb-1 uppercase font-bold tracking-tighter">
                      {product.category || 'Music'}
                    </Text>
                    <Text className="text-sm text-gray-900 font-medium mb-2 leading-4 h-10" numberOfLines={2}>
                      {product.product_name}
                    </Text>
                    
                    <View className="flex-row items-center flex-wrap">
                      {product.discount_percent > 0 ? (
                        <>
                          <Text className="text-xs text-gray-400 line-through mr-2">
                            ₱{product.price.toLocaleString()}
                          </Text>
                          <Text className="text-base font-extrabold text-red-600">
                            ₱{(product.price * (1 - product.discount_percent / 100)).toLocaleString(undefined, {maximumFractionDigits: 0})}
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
            })}
          </View>
        ) : (
          <View className="w-full items-center justify-center py-12">
            <MaterialCommunityIcons name="guitar-pick" size={64} color="#ccc" />
            <Text className="text-lg font-bold text-gray-400 mt-4">No products found</Text>
            <Text className="text-sm text-gray-400">Try adjusting your search.</Text>
          </View>
        )}
      </View>

      <View className="h-10" />
    </ScrollView>
  );
}