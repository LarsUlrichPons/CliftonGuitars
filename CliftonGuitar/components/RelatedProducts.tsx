import { supabase } from "@/lib/supabase";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Text,
  TouchableOpacity,
  View
} from "react-native";

interface RelatedProductsProps {
  currentProductId: any;
  category: string;
}

export default function RelatedProducts({
  currentProductId,
  category,
}: RelatedProductsProps) {
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRelated = async () => {
      // If no category is passed, don't fetch
      if (!category) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // Fetch products: Same category, Active, Not the current one
        const { data, error } = await supabase
          .from("products")
          .select("*")
          .ilike("category", `%${category}%`)
          .neq("product_id", currentProductId)
          .eq("is_active", true)
          .limit(4); // Limit to 4 suggestions

        if (error) throw error;
        setProducts(data || []);
      } catch (err) {
        console.error("Error fetching related products:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchRelated();
  }, [category, currentProductId]);

  if (!loading && products.length === 0) return null;

  return (
    <View className="w-full mt-16 pt-10 border-t border-white/10">
      <Text className="text-2xl font-bold text-white mb-6 uppercase tracking-wider">
        Related Products
      </Text>

      {loading ? (
        <ActivityIndicator size="small" color="#FF9500" />
      ) : (
        <View className="flex-row flex-wrap gap-6 justify-start">
          {products.map((item) => (
            <TouchableOpacity
              key={item.product_id}
              activeOpacity={0.8}
              onPress={() =>
                // Push with replace to update the screen or simple push for stack
                router.push({
                  pathname: "/Client_side/products_detail",
                  params: {
                    id: item.product_id,
                    name: item.product_name,
                    price: item.price,
                    imageUrl: item.image_url,
                    description: item.description,
                    discount: item.discount_percent,
                    category: item.category,
                  },
                })
              }
              className="w-[220px] bg-[#1A1A1A] rounded-lg border border-white/5 hover:border-[#FF9500]/50 transition-all group overflow-hidden"
            >
              <View className="h-48 bg-[#111] p-2 items-center justify-center">
                <Image
                  source={{
                    uri: item.image_url || "https://via.placeholder.com/150",
                  }}
                  className="w-full h-full"
                  resizeMode="contain"
                />
              </View>
              <View className="p-4">
                <Text
                  numberOfLines={1}
                  className="text-white font-bold text-sm mb-1"
                >
                  {item.product_name}
                </Text>
                <Text className="text-[#FF9500] font-bold">
                  ₱{item.price.toLocaleString()}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}
