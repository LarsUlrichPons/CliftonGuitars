import { ChatBubble } from "@/components/chatbubble";
import WebFooter from "@/components/footer";
import WebHeader from "@/components/header";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  ImageBackground,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

// --- CONSTANTS ---
const HERO_SLIDES = [
  {
    id: "1",
    image: require("@/assets/images/bg_web/bg1.png"),
    title1: "Gorgeous",
    title2: "MuzikManila",
    title3: "Telecaster",
  },
  {
    id: "2",
    image: require("@/assets/images/bg_web/bg2.png"),
    title1: "Premium",
    title2: "Electric",
    title3: "Stratocaster",
  },
  {
    id: "3",
    image: require("@/assets/images/bg_web/bg3.png"),
    title1: "Classic",
    title2: "Acoustic",
    title3: "Series",
  },
];

const NEW_ARRIVAL_GAP = 24;
const DESKTOP_PADDING = 80;

const EXPLORE_CATEGORIES = [
  {
    id: "acoustic",
    name: "ACOUSTIC GUITAR",
    category: "Acoustic Guitar",
    bgColor: "#D4A574",
    source: require("@/assets/images/catalog_web/acoustic.png"),
  },
  {
    id: "electric",
    name: "ELECTRIC GUITAR",
    category: "Electric Guitar",
    bgColor: "#8B2635",
    source: require("@/assets/images/catalog_web/electric_guitar-removebg-preview.png"),
  },
  {
    id: "bass",
    name: "BASS",
    category: "Bass Guitar",
    bgColor: "#5B9A8B",
    source: require("@/assets/images/catalog_web/bass_guitar-removebg-preview.png"),
  },
  {
    id: "ukulele",
    name: "UKULELE",
    category: "Ukulele",
    bgColor: "#D4A574",
    source: require("@/assets/images/catalog_web/ukulele-removebg-preview.png"),
  },
  {
    id: "drums",
    name: "DRUMS",
    category: "Drums",
    bgColor: "#8B2635",
    source: require("@/assets/images/catalog_web/drums-removebg-preview.png"),
  },
  {
    id: "piano",
    name: "PIANO",
    category: "Piano",
    bgColor: "#374151",
    source: require("@/assets/images/catalog_web/piano-removebg-preview.png"),
  },
];

export default function HomeWebScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();

  const heroRef = useRef<FlatList>(null);
  const arrivalsRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const [heroIndex, setHeroIndex] = useState(0);
  const [newArrivals, setNewArrivals] = useState<any[]>([]);
  const [loadingArrivals, setLoadingArrivals] = useState(true);
  const [scrollOffset, setScrollOffset] = useState(0);

  // Responsive logic
  const isMobile = width < 768;
  const containerWidth = isMobile ? width - 40 : width - DESKTOP_PADDING * 2;

  // Logic: Show 2 cards on Desktop, 1.2 cards on Mobile
  const cardWidth = isMobile
    ? containerWidth * 0.82
    : (containerWidth - NEW_ARRIVAL_GAP) / 2;

  const fetchNewArrivals = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*, inventory(stock_quantity)")
        .eq("is_active", true)
        .order("date_added", { ascending: false })
        .limit(10);
      if (error) throw error;
      setNewArrivals(data || []);
    } catch (err) {
      console.error("Error fetching arrivals:", err);
    } finally {
      setLoadingArrivals(false);
    }
  }, []);

  useEffect(() => {
    fetchNewArrivals();
  }, [fetchNewArrivals]);

  // Hero Auto-scroll
  useEffect(() => {
    const interval = setInterval(() => {
      const nextIndex = (heroIndex + 1) % HERO_SLIDES.length;
      heroRef.current?.scrollToIndex({ index: nextIndex, animated: true });
      setHeroIndex(nextIndex);
    }, 5000);
    return () => clearInterval(interval);
  }, [heroIndex]);

  const handleArrivalsScroll = (direction: "prev" | "next") => {
    // On Desktop, move by 2 cards. On Mobile, move by 1 card.
    const step = isMobile
      ? cardWidth + NEW_ARRIVAL_GAP
      : cardWidth * 2 + NEW_ARRIVAL_GAP * 2;
    const targetOffset =
      direction === "next" ? scrollOffset + step : scrollOffset - step;

    arrivalsRef.current?.scrollToOffset({
      offset: Math.max(0, targetOffset),
      animated: true,
    });
  };

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* 1. HERO SLIDER */}
        <View style={{ width, height }}>
          <FlatList
            ref={heroRef}
            data={HERO_SLIDES}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <ImageBackground
                source={item.image}
                resizeMode="cover"
                style={{ width, height }}
              >
                <View className="absolute inset-0 bg-black/40" />
                <View
                  className={`flex-1 justify-center ${isMobile ? "px-8" : "px-24"}`}
                >
                  <Text
                    className={`text-white ${isMobile ? "text-3xl" : "text-5xl"} font-light`}
                  >
                    {item.title1}
                  </Text>
                  <Text
                    className={`text-white ${isMobile ? "text-3xl" : "text-5xl"} font-light`}
                  >
                    {item.title2}
                  </Text>
                  <Text
                    className={`text-white ${isMobile ? "text-5xl" : "text-7xl"} font-bold mb-8`}
                  >
                    {item.title3}
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push("/Client_side/products")}
                  >
                    <LinearGradient
                      colors={["#FF9500", "#E68600"]}
                      className="px-10 py-4 rounded-full self-start"
                    >
                      <Text className="text-white font-bold tracking-widest">
                        SHOP NOW
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </ImageBackground>
            )}
          />
        </View>

        {/* 2. NEW ARRIVALS */}
        <View className={`py-${isMobile ? "16" : "32"} bg-[#1A1A1A]`}>
          <View className="mb-12 items-center">
            <Text
              className={`text-white ${isMobile ? "text-2xl" : "text-4xl"} font-bold tracking-[4px]`}
            >
              NEW ARRIVALS
            </Text>
            <View className="h-1 w-24 bg-[#FF9500] rounded-full mt-4" />
          </View>

          <View className="relative w-full">
            {/* LEFT ARROW - Always visible on Desktop screens */}
            {!isMobile && (
              <TouchableOpacity
                onPress={() => handleArrivalsScroll("prev")}
                style={{
                  position: "absolute",
                  left: 20,
                  top: "50%",
                  transform: [{ translateY: -25 }],
                  zIndex: 50,
                }}
                className="bg-black/70 p-4 rounded-full border border-white/10 shadow-xl"
              >
                <Ionicons name="chevron-back" size={28} color="white" />
              </TouchableOpacity>
            )}

            {loadingArrivals ? (
              <ActivityIndicator size="large" color="#FF9500" />
            ) : (
              <FlatList
                ref={arrivalsRef}
                key={`list-${isMobile ? "mob" : "desk"}`} // FORCES RE-RENDER ON RESIZE
                data={newArrivals}
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={
                  isMobile
                    ? cardWidth + NEW_ARRIVAL_GAP
                    : cardWidth * 2 + NEW_ARRIVAL_GAP * 2
                }
                decelerationRate="fast"
                contentContainerStyle={{
                  paddingHorizontal: isMobile ? 20 : DESKTOP_PADDING,
                }}
                onScroll={(e) => setScrollOffset(e.nativeEvent.contentOffset.x)}
                scrollEventThrottle={16}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() =>
                      router.push({
                        pathname: "/Client_side/products_detail",
                        params: {
                          id: item.product_id,
                          name: item.product_name,

                          imageUrl: item.image_url,
                        },
                      })
                    }
                    className="bg-[#222] rounded-2xl overflow-hidden flex-row items-center border border-white/5"
                    style={{
                      width: cardWidth,
                      height: isMobile ? 200 : 280,
                      marginRight: NEW_ARRIVAL_GAP,
                    }}
                  >
                    <View className="w-[40%] h-full bg-[#2A2A2A] justify-center items-center">
                      <Image
                        source={{ uri: item.image_url }}
                        className="w-[110%] h-[110%]"
                        resizeMode="contain"
                      />
                    </View>
                    <View className="flex-1 p-6">
                      <Text className="text-[#FF9500] font-bold text-[10px] mb-1 uppercase tracking-widest">
                        New Drop
                      </Text>
                      <Text
                        className={`text-white ${isMobile ? "text-lg" : "text-2xl"} font-bold mb-2`}
                        numberOfLines={2}
                      >
                        {item.product_name}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}

            {/* RIGHT ARROW */}
            {!isMobile && (
              <TouchableOpacity
                onPress={() => handleArrivalsScroll("next")}
                style={{
                  position: "absolute",
                  right: 20,
                  top: "50%",
                  transform: [{ translateY: -25 }],
                  zIndex: 50,
                }}
                className="bg-black/70 p-4 rounded-full border border-white/10 shadow-xl"
              >
                <Ionicons name="chevron-forward" size={28} color="white" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* 3. EXPLORE CATEGORIES */}
        <View className="py-24 items-center bg-[#121212]">
          <Text className="text-white text-4xl font-bold tracking-[4px] mb-16 text-center">
            EXPLORE CATEGORIES
          </Text>
          <View className="flex-row flex-wrap justify-center gap-6 px-10">
            {EXPLORE_CATEGORIES.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() =>
                  router.push({
                    pathname: "/Client_side/products",
                    params: { category: item.category },
                  })
                }
                className="rounded-2xl overflow-hidden relative"
                style={{
                  width: isMobile ? 150 : 260,
                  height: isMobile ? 220 : 380,
                  backgroundColor: item.bgColor,
                }}
              >
                <Image
                  source={item.source}
                  className="w-full h-full p-4"
                  resizeMode="contain"
                  style={{
                    width: isMobile ? 150 : 260,
                    height: isMobile ? 220 : 380,
                  }}
                />
                <LinearGradient
                  colors={["transparent", "rgba(0,0,0,0.8)"]}
                  className="absolute inset-0 justify-end p-6"
                >
                  <Text className="text-white font-bold text-center uppercase text-xs">
                    {item.name}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <WebFooter />
      </ScrollView>
    </View>
  );
}
