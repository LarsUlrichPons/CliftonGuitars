import { Feather, Ionicons } from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import AdminSidebar from "../../components/AdminSidebar";
import { supabase } from "../../lib/supabase";

// --- Type Definition ---
type Product = {
  product_id: number;
  product_name: string;
  category: string | null;
  price: number;
  image_url: string | null;
  description: string | null;
  is_active: boolean | null;
  discount_percent: number | null;
  inventory: { stock_quantity: number | null }[];
};

const CATEGORIES = [
  "Acoustic Guitar",
  "Electric Guitar",
  "Bass Guitar",
  "Ukulele",
  "Drums",
  "Percussion",
  "Piano",
  "Keyboards",
  "Synthesizers",
  "Violin",
  "Cello",
  "Trumpet",
  "Saxophone",
  "Flute",
  "Amplifiers",
  "Microphones",
  "Studio Gear",
  "Accessories",
  "Other",
];

// --- COMPONENT: CUSTOM ALERT MODAL ---
const CustomModal = ({
  visible,
  title,
  message,
  type,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  type: "success" | "error" | "confirm";
  onConfirm: () => void;
  onCancel: () => void;
}) => {
  if (!visible) return null;

  let iconName: any = "checkmark-circle";
  let iconColor = "#4ADE80";
  if (type === "error") {
    iconName = "alert-circle";
    iconColor = "#EF4444";
  } else if (type === "confirm") {
    iconName = "log-out-outline";
    iconColor = "#FF9500";
  }

  return (
    <Modal animationType="fade" transparent={true} visible={visible}>
      <View className="flex-1 items-center justify-center bg-black/80 p-6 z-[999]">
        <View className="bg-[#1A1A1A] rounded-xl w-full max-w-sm p-8 border border-white/10 shadow-2xl items-center">
          <Ionicons
            name={iconName}
            size={56}
            color={iconColor}
            className="mb-4"
          />
          <Text className="text-xl font-bold text-white text-center mb-2">
            {title}
          </Text>
          <Text className="text-gray-400 text-center mb-8 leading-5">
            {message}
          </Text>

          {type === "confirm" ? (
            <View className="flex-row gap-4 w-full">
              <TouchableOpacity
                onPress={onCancel}
                className="flex-1 py-3 rounded-lg border border-white/10 items-center hover:bg-white/5 transition-colors"
              >
                <Text className="text-white font-bold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onConfirm}
                className="flex-1 py-3 rounded-lg bg-[#FF9500] hover:bg-[#E68A00] items-center transition-colors"
              >
                <Text className="text-black font-bold">Confirm</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={onConfirm}
              className="w-full py-3 rounded-lg bg-[#FF9500] hover:bg-[#E68A00] items-center transition-colors"
            >
              <Text className="text-black font-bold uppercase tracking-widest text-sm">
                OK
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
};

export default function Admin_Products() {
  const router = useRouter();
  const { width } = useWindowDimensions();

  // --- RESPONSIVE BREAKPOINTS ---
  const isDesktop = width >= 1024;
  const isSmallMobile = width < 480;

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // --- Modals State ---
  const [modalVisible, setModalVisible] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [bulkSaleModalVisible, setBulkSaleModalVisible] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);

  // --- Single Product Form State ---
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState("0");
  const [description, setDescription] = useState("");
  const [stock, setStock] = useState("0");
  const [image, setImage] = useState<string | null>(null);
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // --- Bulk Sale Form State ---
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkDiscount, setBulkDiscount] = useState("0");
  const [bulkProcessing, setBulkProcessing] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");

  const [alertModalVisible, setAlertModalVisible] = useState(false);
  const [alertModalConfig, setAlertModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error" | "confirm",
    onConfirm: () => {},
  });

  const showModal = (
    title: string,
    message: string,
    type: "success" | "error" | "confirm",
    onConfirm?: () => void,
  ) => {
    setAlertModalConfig({
      title,
      message,
      type,
      onConfirm: onConfirm || (() => setAlertModalVisible(false)),
    });
    setAlertModalVisible(true);
  };

  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const fetchProducts = async () => {
    if (products.length === 0) setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select(`*, inventory ( stock_quantity )`)
      .order("product_id", { ascending: false });
    if (error) console.error(error);
    else setProducts(data || []);
    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      fetchProducts();
    }, []),
  );

  const filteredProducts = products.filter((product) =>
    product.product_name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setImage(result.assets[0].uri);
      setBase64Image(result.assets[0].base64 || null);
    }
  };

  const uploadImage = async () => {
    if (!base64Image) return image;
    try {
      const fileName = `${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from("products")
        .upload(fileName, decode(base64Image), { contentType: "image/jpeg" });
      if (error) throw error;
      const { data } = supabase.storage.from("products").getPublicUrl(fileName);
      return data.publicUrl;
    } catch (error: any) {
      console.error("Upload Error:", error);
      return null;
    }
  };

  const openEditModal = (item: Product) => {
    setEditingId(item.product_id);
    setName(item.product_name);
    setCategory(item.category || "");
    setPrice(item.price.toString());
    setDiscount(item.discount_percent?.toString() || "0");
    setDescription(item.description || "");
    setStock((item.inventory?.[0]?.stock_quantity || 0).toString());
    setImage(item.image_url);
    setBase64Image(null);
    setModalVisible(true);
  };

  const handleApplyBulkSale = async () => {
    if (!bulkCategory) {
      showModal("Error", "Please select a category first.", "error");
      return;
    }

    setBulkProcessing(true);
    try {
      const discountValue = parseInt(bulkDiscount) || 0;

      const { error: updateError } = await supabase
        .from("products")
        .update({ discount_percent: discountValue })
        .eq("category", bulkCategory);

      if (updateError) throw updateError;

      if (discountValue > 0) {
        const { data: users } = await supabase
          .from("customers")
          .select("user_id");

        if (users && users.length > 0) {
          const notifications = users.map((u) => ({
            user_id: u.user_id,
            title: `${bulkCategory} Sale! 🎸`,
            message: `Massive drop! Get ${discountValue}% OFF on all ${bulkCategory} for a limited time!`,
            type: "sale",
          }));
          await supabase.from("notifications").insert(notifications);
        }
      }

      setBulkSaleModalVisible(false);
      setBulkCategory("");
      setBulkDiscount("0");
      fetchProducts();

      const statusMsg =
        discountValue === 0
          ? `Sale removed from all ${bulkCategory} products.`
          : `${discountValue}% OFF applied to ${bulkCategory} and broadcasted!`;

      showModal("Success", statusMsg, "success");
    } catch (error: any) {
      showModal("Error", error.message, "error");
    } finally {
      setBulkProcessing(false);
    }
  };

  const notifyWishlistUsers = async (
    productId: number,
    title: string,
    message: string,
    type: "sale" | "update" | "system",
  ) => {
    const { data: wishlists } = await supabase
      .from("wishlist")
      .select("user_id")
      .eq("product_id", productId);
    if (wishlists && wishlists.length > 0) {
      const notifications = wishlists.map((w) => ({
        user_id: w.user_id,
        type,
        title,
        message,
        is_read: false,
      }));
      await supabase.from("notifications").insert(notifications);
    }
  };

  const handleSaveProduct = async () => {
    if (!name || !price || !category) {
      showModal("Error", "Please fill required fields.", "error");
      return;
    }

    setUploading(true);
    try {
      let imageUrl = image;
      if (base64Image) imageUrl = await uploadImage();

      const productData = {
        product_name: name,
        category,
        price: parseFloat(price),
        discount_percent: parseInt(discount) || 0,
        description,
        image_url: imageUrl,
      };

      let productId = editingId;
      let prevStock = 0,
        prevPrice = 0,
        prevDiscount = 0;
      let isEditMode = !!editingId;

      if (isEditMode && editingId) {
        const { data: oldProd } = await supabase
          .from("products")
          .select("price, discount_percent")
          .eq("product_id", editingId)
          .single();
        const { data: oldInv } = await supabase
          .from("inventory")
          .select("stock_quantity")
          .eq("product_id", editingId)
          .single();
        if (oldProd) {
          prevPrice = oldProd.price;
          prevDiscount = oldProd.discount_percent || 0;
        }
        if (oldInv) prevStock = oldInv.stock_quantity || 0;
      }

      if (editingId) {
        const { error } = await supabase
          .from("products")
          .update(productData)
          .eq("product_id", editingId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("products")
          .insert([{ ...productData, is_active: true }])
          .select();
        if (error) throw error;
        if (data) productId = data[0].product_id;
      }

      if (productId) {
        const newStock = parseInt(stock) || 0;
        const newPrice = parseFloat(price) || 0;
        const newDiscount = parseInt(discount) || 0;

        const { data: existingInv } = await supabase
          .from("inventory")
          .select("inventory_id")
          .eq("product_id", productId)
          .maybeSingle();
        if (existingInv)
          await supabase
            .from("inventory")
            .update({ stock_quantity: newStock })
            .eq("product_id", productId);
        else
          await supabase
            .from("inventory")
            .insert({ product_id: productId, stock_quantity: newStock });

        if (isEditMode && productId) {
          if (prevStock === 0 && newStock > 0)
            await notifyWishlistUsers(
              productId,
              "Back in Stock 🎸",
              `Good news ${name} is available again.`,
              "update",
            );
          if (prevStock > 0 && newStock === 0)
            await notifyWishlistUsers(
              productId,
              "Sold Out 😔",
              `${name} has just run out of stock.`,
              "update",
            );
          if (prevPrice > newPrice)
            await notifyWishlistUsers(
              productId,
              "Price Drop 📉",
              `${name} is now only ₱${newPrice.toLocaleString()}`,
              "sale",
            );
          if (newDiscount > prevDiscount && newDiscount > 0) {
            const finalPrice = newPrice * (1 - newDiscount / 100);
            await notifyWishlistUsers(
              productId,
              "Big Sale 🎉",
              `${name} is now ${newDiscount}% OFF! New price: ₱${finalPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
              "sale",
            );
          }
        }
      }

      setModalVisible(false);
      resetForm();
      fetchProducts();
      showModal(
        "Success",
        editingId
          ? "Product updated successfully!"
          : "Product added successfully!",
        "success",
      );
    } catch (error: any) {
      showModal("Error", error.message, "error");
    } finally {
      setUploading(false);
    }
  };

  const toggleProductStatus = async (
    id: number,
    currentStatus: boolean | null,
  ) => {
    const newStatus = !currentStatus;
    setProducts((prev) =>
      prev.map((p) =>
        p.product_id === id ? { ...p, is_active: newStatus } : p,
      ),
    );
    const { error } = await supabase
      .from("products")
      .update({ is_active: newStatus })
      .eq("product_id", id);
    if (error) fetchProducts();
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setCategory("");
    setPrice("");
    setDiscount("0");
    setDescription("");
    setStock("0");
    setImage(null);
    setBase64Image(null);
  };

  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      <CustomModal
        visible={alertModalVisible}
        title={alertModalConfig.title}
        message={alertModalConfig.message}
        type={alertModalConfig.type}
        onConfirm={alertModalConfig.onConfirm}
        onCancel={() => setAlertModalVisible(false)}
      />

      <AdminSidebar
        activeTab="products"
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentUser={currentUser}
      />

      <View className="flex-1 h-full bg-gray-50 flex-col">
        {/* HEADER */}
        <View className="bg-white px-4 md:px-8 py-4 border-b border-gray-200 flex-row justify-between items-center shadow-sm z-30 flex-wrap">
          <View className="flex-row items-center flex-1 mr-2 md:mr-4">
            {!isDesktop && (
              <TouchableOpacity
                onPress={() => setIsSidebarOpen(true)}
                className="mr-3"
              >
                <Feather name="menu" size={24} color="#374151" />
              </TouchableOpacity>
            )}
            <Text className="text-xl md:text-2xl font-bold text-gray-900 mr-4 md:mr-8">
              Products
            </Text>

            {isDesktop && (
              <View className="flex-1 flex-row items-center bg-gray-100 rounded-full px-4 py-2 border border-gray-200 max-w-md">
                <Feather
                  name="search"
                  size={18}
                  color="#9CA3AF"
                  style={{ marginRight: 8 }}
                />
                <TextInput
                  placeholder="Search products"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  className="flex-1 text-sm text-gray-700"
                  placeholderTextColor="#9CA3AF"
                  style={
                    Platform.OS === "web"
                      ? ({ outlineStyle: "none" } as any)
                      : {}
                  }
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery("")}>
                    <Feather name="x" size={16} color="#9CA3AF" />
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          <View className="flex-row gap-2">
            <TouchableOpacity
              onPress={() => setBulkSaleModalVisible(true)}
              className="flex-row items-center bg-orange-100 hover:bg-orange-200 border border-orange-200 px-3 md:px-4 py-2.5 rounded-lg shadow-sm transition-all"
            >
              <Feather name="percent" size={16} color="#EA580C" />
              {!isSmallMobile && (
                <Text className="text-orange-700 font-bold ml-2">Sale</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                resetForm();
                setModalVisible(true);
              }}
              className="flex-row items-center bg-blue-600 hover:bg-blue-700 px-3 md:px-5 py-2.5 rounded-lg shadow-sm transition-all"
            >
              <Feather name="plus" size={18} color="#FFF" />
              {!isSmallMobile && (
                <Text className="text-white font-bold ml-2">Add Product</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* MOBILE SEARCH */}
        {!isDesktop && (
          <View className="bg-white px-4 pb-4 border-b border-gray-200 z-20">
            <View className="bg-gray-100 px-4 py-2 rounded-full flex-row items-center border border-gray-200">
              <Feather
                name="search"
                size={18}
                color="#9CA3AF"
                style={{ marginRight: 8 }}
              />
              <TextInput
                placeholder="Search products..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                className="flex-1 text-sm text-gray-700"
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>
        )}

        <ScrollView
          className="flex-1 p-4 md:p-6"
          contentContainerStyle={{ paddingBottom: 50 }}
        >
          {isDesktop && products.length > 0 && (
            <View className="flex-row px-6 py-3 mb-2 bg-gray-200 rounded-t-lg border-b border-gray-300">
              <Text className="w-20 font-bold text-gray-600 text-xs uppercase">
                Image
              </Text>
              <Text className="flex-1 font-bold text-gray-600 text-xs uppercase">
                Product Name
              </Text>
              <Text className="w-32 font-bold text-gray-600 text-xs uppercase text-right mr-6">
                Price
              </Text>
              <Text className="w-24 font-bold text-gray-600 text-xs uppercase text-center">
                Stock
              </Text>
              <Text className="w-24 font-bold text-gray-600 text-xs uppercase text-center">
                Status
              </Text>
              <Text className="w-20 font-bold text-gray-600 text-xs uppercase text-center">
                Actions
              </Text>
            </View>
          )}

          {loading ? (
            <ActivityIndicator size="large" color="#3B82F6" className="mt-20" />
          ) : filteredProducts.length === 0 ? (
            <View className="items-center justify-center mt-20 opacity-50">
              <Feather name="package" size={64} color="#9CA3AF" />
              <Text className="text-gray-500 mt-4 text-lg">
                No products found.
              </Text>
            </View>
          ) : (
            filteredProducts.map((item) => {
              const currentStock = item.inventory?.[0]?.stock_quantity || 0;
              const hasDiscount = (item.discount_percent || 0) > 0;
              const finalPrice = hasDiscount
                ? item.price * (1 - (item.discount_percent || 0) / 100)
                : item.price;

              return (
                <View
                  key={item.product_id}
                  className={`bg-white rounded-xl mb-3 border border-gray-100 shadow-sm overflow-hidden ${isDesktop ? "flex-row items-center px-6 py-4" : "p-4"}`}
                >
                  {/* --- RESPONSIVE CARD LOGIC --- */}
                  {!isDesktop ? (
                    // MOBILE COMPACT VIEW
                    <View className="flex-row">
                      <Image
                        source={{
                          uri:
                            item.image_url || "https://via.placeholder.com/100",
                        }}
                        className="w-24 h-24 rounded-lg bg-gray-100 mr-4 border border-gray-200"
                        resizeMode="cover"
                      />
                      <View className="flex-1 justify-between">
                        <View className="flex-row justify-between items-start">
                          <View className="flex-1 pr-2">
                            <Text
                              className="font-bold text-gray-900 text-base"
                              numberOfLines={2}
                            >
                              {item.product_name}
                            </Text>
                            <Text className="text-gray-500 text-xs mt-1">
                              {item.category}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => openEditModal(item)}
                            className="p-2 bg-gray-50 rounded-full border border-gray-200 hover:bg-gray-100"
                          >
                            <Feather name="edit-2" size={14} color="#6B7280" />
                          </TouchableOpacity>
                        </View>

                        <View className="mt-3 flex-row items-end justify-between">
                          <View>
                            {hasDiscount ? (
                              <View>
                                <Text className="text-gray-400 text-[10px] line-through">
                                  ₱{item.price.toLocaleString()}
                                </Text>
                                <View className="flex-row items-center gap-1.5">
                                  <Text className="text-red-600 font-bold text-sm">
                                    ₱
                                    {finalPrice.toLocaleString(undefined, {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </Text>
                                  <Text className="text-[9px] font-bold text-white bg-red-500 px-1 py-0.5 rounded uppercase">
                                    -{item.discount_percent}%
                                  </Text>
                                </View>
                              </View>
                            ) : (
                              <Text className="text-gray-900 font-bold text-sm">
                                ₱{item.price.toLocaleString()}
                              </Text>
                            )}
                          </View>

                          <View className="items-end gap-2">
                            <View
                              className={`px-2 py-0.5 rounded ${currentStock > 0 ? "bg-green-100" : "bg-red-100"}`}
                            >
                              <Text
                                className={`text-[10px] font-bold ${currentStock > 0 ? "text-green-700" : "text-red-700"}`}
                              >
                                {currentStock} Units
                              </Text>
                            </View>
                            <Switch
                              trackColor={{ false: "#EF4444", true: "#10B981" }}
                              thumbColor={"#FFFFFF"}
                              onValueChange={() =>
                                toggleProductStatus(
                                  item.product_id,
                                  item.is_active || false,
                                )
                              }
                              value={item.is_active || false}
                              style={{
                                transform: [{ scaleX: 0.7 }, { scaleY: 0.7 }],
                                margin: -5,
                              }}
                            />
                          </View>
                        </View>
                      </View>
                    </View>
                  ) : (
                    // DESKTOP TABLE ROW VIEW
                    <>
                      <View className="w-20 mr-4">
                        <Image
                          source={{
                            uri:
                              item.image_url ||
                              "https://via.placeholder.com/100",
                          }}
                          className="w-16 h-16 rounded-md bg-gray-100 border border-gray-200"
                          resizeMode="cover"
                        />
                      </View>

                      <View className="flex-1 mr-4">
                        <Text
                          className="font-bold text-gray-900 text-sm"
                          numberOfLines={2}
                        >
                          {item.product_name}
                        </Text>
                        <Text className="text-gray-500 text-xs mt-1">
                          {item.category}
                        </Text>
                      </View>

                      <View className="w-32 items-end mr-6">
                        {hasDiscount ? (
                          <View className="items-end">
                            <Text className="text-gray-400 text-xs line-through">
                              ₱{item.price.toLocaleString()}
                            </Text>
                            <View className="flex-row items-center gap-2">
                              <Text className="text-red-600 font-bold text-sm">
                                ₱
                                {finalPrice.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </Text>
                              <Text className="text-[9px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded uppercase">
                                -{item.discount_percent}%
                              </Text>
                            </View>
                          </View>
                        ) : (
                          <Text className="text-gray-900 font-bold text-sm">
                            ₱{item.price.toLocaleString()}
                          </Text>
                        )}
                      </View>

                      <View className="w-24 items-center">
                        <View
                          className={`px-2 py-1 rounded ${currentStock > 0 ? "bg-green-100" : "bg-red-100"}`}
                        >
                          <Text
                            className={`text-xs font-bold ${currentStock > 0 ? "text-green-700" : "text-red-700"}`}
                          >
                            {currentStock} Units
                          </Text>
                        </View>
                      </View>

                      <View className="w-24 items-center">
                        <Switch
                          trackColor={{ false: "#EF4444", true: "#10B981" }}
                          thumbColor={"#FFFFFF"}
                          onValueChange={() =>
                            toggleProductStatus(
                              item.product_id,
                              item.is_active || false,
                            )
                          }
                          value={item.is_active || false}
                          style={{
                            transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }],
                          }}
                        />
                      </View>

                      <View className="w-20 items-center">
                        <TouchableOpacity
                          onPress={() => openEditModal(item)}
                          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                        >
                          <Feather name="edit-2" size={18} color="#6B7280" />
                        </TouchableOpacity>
                      </View>
                    </>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>

        {/* === MODALS === */}
        {/* BULK CATEGORY SALE MODAL */}
        <Modal
          visible={bulkSaleModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setBulkSaleModalVisible(false)}
        >
          <View className="flex-1 bg-black/50 justify-center items-center p-4 z-[100]">
            <View className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden w-[95%]">
              <View className="p-4 md:p-5 border-b border-orange-100 flex-row justify-between items-center bg-orange-50">
                <View className="flex-row items-center">
                  <Feather
                    name="percent"
                    size={20}
                    color="#EA580C"
                    style={{ marginRight: 8 }}
                  />
                  <Text className="text-lg font-bold text-orange-900">
                    Category Sale
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setBulkSaleModalVisible(false)}
                  className="p-1 bg-white rounded-full border border-orange-200"
                >
                  <Feather name="x" size={20} color="#EA580C" />
                </TouchableOpacity>
              </View>

              <ScrollView
                className="max-h-[70vh] p-4 md:p-6"
                showsVerticalScrollIndicator={false}
              >
                <Text className="text-gray-500 text-sm mb-6">
                  Instantly apply a discount to every product within a specific
                  category.
                </Text>

                <View className="mb-6">
                  <Text className="text-xs font-bold text-gray-500 mb-2 uppercase">
                    1. Select Category
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {CATEGORIES.map((cat) => (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => {
                          setBulkCategory(cat);
                          const itemsInCategory = products.filter(
                            (p) => p.category === cat,
                          );
                          if (itemsInCategory.length > 0) {
                            setBulkDiscount(
                              (
                                itemsInCategory[0].discount_percent || 0
                              ).toString(),
                            );
                          } else {
                            setBulkDiscount("0");
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg border transition-all ${bulkCategory === cat ? "bg-orange-100 border-orange-400" : "bg-white border-gray-200"}`}
                      >
                        <Text
                          className={`text-xs font-medium ${bulkCategory === cat ? "text-orange-800" : "text-gray-600"}`}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View className="mb-4">
                  <Text className="text-xs font-bold text-gray-500 mb-2 uppercase">
                    2. Select Discount
                  </Text>
                  <View className="flex-row flex-wrap gap-2 items-center">
                    {["0", "10", "15", "20", "30", "40", "50", "75"].map(
                      (percent) => (
                        <TouchableOpacity
                          key={percent}
                          onPress={() => setBulkDiscount(percent)}
                          className={`px-3 py-2 rounded-lg border transition-all ${bulkDiscount === percent ? "bg-orange-500 border-orange-500 shadow-sm" : "bg-white border-gray-200"}`}
                        >
                          <Text
                            className={`text-xs font-bold ${bulkDiscount === percent ? "text-white" : "text-gray-700"}`}
                          >
                            {percent === "0" ? "No Sale" : `${percent}%`}
                          </Text>
                        </TouchableOpacity>
                      ),
                    )}
                  </View>
                </View>
              </ScrollView>

              <View className="p-4 bg-gray-50 border-t border-gray-100 flex-row justify-end gap-3">
                <TouchableOpacity
                  onPress={() => setBulkSaleModalVisible(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 bg-white"
                >
                  <Text className="text-gray-700 font-medium">Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleApplyBulkSale}
                  disabled={bulkProcessing || !bulkCategory}
                  className={`px-6 py-2 rounded-lg shadow-sm flex-row items-center ${bulkProcessing || !bulkCategory ? "bg-orange-300" : "bg-orange-600"}`}
                >
                  {bulkProcessing ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text className="text-white font-bold">Apply</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* EDIT/ADD PRODUCT MODAL */}
        <Modal
          visible={modalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setModalVisible(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            className="flex-1"
          >
            <View className="flex-1 bg-black/50 justify-center items-center p-4">
              <View
                className={`bg-white rounded-2xl shadow-2xl overflow-hidden w-full w-[95%] max-w-[600px] max-h-[90%]`}
              >
                <View className="px-4 md:px-6 py-4 border-b border-gray-100 flex-row justify-between items-center bg-white">
                  <Text className="text-lg font-bold text-gray-900">
                    {editingId ? "Edit Product" : "New Product"}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setModalVisible(false)}
                    className="p-1 rounded-full hover:bg-gray-100"
                  >
                    <Feather name="x" size={24} color="#6B7280" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  className="p-4 md:p-6"
                  showsVerticalScrollIndicator={false}
                >
                  {/* Image and Basic Info - Stack on mobile, Row on desktop */}
                  <View
                    className={`flex-col md:flex-row gap-4 md:gap-6 mb-6 ${!isDesktop ? "items-center" : "items-start"}`}
                  >
                    <TouchableOpacity
                      onPress={pickImage}
                      className="w-32 h-32 bg-gray-50 rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center hover:bg-gray-100 transition-colors"
                    >
                      {image ? (
                        <Image
                          source={{ uri: image }}
                          className="w-full h-full rounded-lg"
                          resizeMode="cover"
                        />
                      ) : (
                        <View className="items-center p-2">
                          <Feather name="camera" size={24} color="#9CA3AF" />
                          <Text className="text-[10px] text-gray-400 text-center mt-1">
                            Add Photo
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    <View className="flex-1 w-full gap-3">
                      <View>
                        <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                          Product Name
                        </Text>
                        <TextInput
                          value={name}
                          onChangeText={setName}
                          className="bg-gray-50 border border-gray-200 p-2.5 rounded-lg text-sm"
                          placeholder="e.g. Cliftunes"
                          style={
                            Platform.OS === "web"
                              ? ({ outlineStyle: "none" } as any)
                              : {}
                          }
                        />
                      </View>
                      <View>
                        <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                          Category
                        </Text>
                        <TouchableOpacity
                          onPress={() => setCategoryModalVisible(true)}
                          className="bg-gray-50 border border-gray-200 p-2.5 rounded-lg flex-row justify-between items-center"
                        >
                          <Text
                            className={`text-sm ${category ? "text-gray-900" : "text-gray-400"}`}
                          >
                            {category || "Select Category"}
                          </Text>
                          <Feather
                            name="chevron-down"
                            size={16}
                            color="#9CA3AF"
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {/* Price and Stock - Responsive row with wrap */}
                  <View className="flex-row flex-wrap md:flex-nowrap gap-4 mb-6">
                    <View className="flex-1 min-w-[120px]">
                      <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                        Price (₱)
                      </Text>
                      <TextInput
                        value={price}
                        onChangeText={setPrice}
                        keyboardType="numeric"
                        className="bg-gray-50 border border-gray-200 p-2.5 rounded-lg text-sm w-full h-12"
                        placeholder="0.00"
                        style={
                          Platform.OS === "web"
                            ? ({ outlineStyle: "none" } as any)
                            : {}
                        }
                      />
                    </View>

                    {/* --- STOCK QUANTITY WITH LARGE FIXED PLUS/MINUS BUTTONS --- */}
                    <View className="flex-1 min-w-[120px]">
                      <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                        Stock Quantity
                      </Text>
                      <View className="flex-row items-center border border-gray-200 rounded-lg bg-gray-50 h-12">
                        <TouchableOpacity
                          onPress={() => {
                            const val = parseInt(stock) || 0;
                            if (val > 0) setStock((val - 1).toString());
                          }}
                          className="w-12 h-12 bg-gray-100 border-r border-gray-200 justify-center items-center rounded-l-lg"
                        >
                          <Feather name="minus" size={18} color="#4B5563" />
                        </TouchableOpacity>

                        <TextInput
                          value={stock}
                          onChangeText={(val) =>
                            setStock(val.replace(/[^0-9]/g, ""))
                          }
                          keyboardType="numeric"
                          className="flex-1 text-center font-bold text-gray-800 text-base h-12"
                          style={
                            Platform.OS === "web"
                              ? ({ outlineStyle: "none" } as any)
                              : {}
                          }
                        />

                        <TouchableOpacity
                          onPress={() => {
                            const val = parseInt(stock) || 0;
                            setStock((val + 1).toString());
                          }}
                          className="w-12 h-12 bg-gray-100 border-l border-gray-200 justify-center items-center rounded-r-lg"
                        >
                          <Feather name="plus" size={18} color="#4B5563" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {/* QUICK SALE PRESETS */}
                  <View className="mb-6 bg-orange-50 p-4 rounded-xl border border-orange-100">
                    <View className="flex-row justify-between items-center mb-3">
                      <Text className="text-xs font-bold text-orange-600 uppercase tracking-widest flex-row items-center">
                        <Feather name="tag" size={12} color="#EA580C" />{" "}
                        Individual Sale
                      </Text>
                      {discount !== "0" && discount !== "" && (
                        <Text className="text-[10px] font-bold text-red-500 bg-red-100 px-2 py-1 rounded">
                          {discount}% OFF
                        </Text>
                      )}
                    </View>
                    <View className="flex-row flex-wrap gap-2 items-center">
                      {["0", "10", "15", "20", "30", "40", "50", "75"].map(
                        (percent) => (
                          <TouchableOpacity
                            key={percent}
                            onPress={() => setDiscount(percent)}
                            className={`px-3 py-2 rounded-lg border transition-all ${discount === percent ? "bg-orange-500 border-orange-500 shadow-sm" : "bg-white border-orange-200"}`}
                          >
                            <Text
                              className={`text-xs font-bold ${discount === percent ? "text-white" : "text-orange-700"}`}
                            >
                              {percent === "0" ? "No Sale" : `${percent}%`}
                            </Text>
                          </TouchableOpacity>
                        ),
                      )}
                    </View>
                  </View>

                  <View className="mb-6">
                    <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                      Description
                    </Text>
                    <TextInput
                      value={description}
                      onChangeText={setDescription}
                      multiline
                      numberOfLines={4}
                      className="bg-gray-50 border border-gray-200 p-3 rounded-lg text-sm h-24 w-full"
                      placeholder="Product description..."
                      style={
                        Platform.OS === "web"
                          ? ({
                              textAlignVertical: "top",
                              outlineStyle: "none",
                            } as any)
                          : { textAlignVertical: "top" }
                      }
                    />
                  </View>
                </ScrollView>

                <View className="p-4 border-t border-gray-100 bg-gray-50 flex-row justify-end gap-3">
                  <TouchableOpacity
                    onPress={() => setModalVisible(false)}
                    className="px-4 py-2 rounded-lg border border-gray-300 bg-white"
                  >
                    <Text className="text-gray-700 font-medium">Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveProduct}
                    disabled={uploading}
                    className={`px-6 py-2 rounded-lg shadow-sm ${uploading ? "bg-blue-400" : "bg-blue-600"}`}
                  >
                    {uploading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text className="text-white font-bold">
                        {editingId ? "Update" : "Create"}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* CATEGORY SELECTION MODAL */}
        <Modal
          visible={categoryModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setCategoryModalVisible(false)}
        >
          <View className="flex-1 bg-black/50 justify-center items-center p-4 z-[101]">
            <View className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden max-h-[80%] w-[95%]">
              <View className="p-4 md:p-5 border-b border-gray-100 flex-row justify-between items-center bg-gray-50">
                <Text className="text-lg font-bold text-gray-800">
                  Select Category
                </Text>
                <TouchableOpacity
                  onPress={() => setCategoryModalVisible(false)}
                  className="p-1 bg-white rounded-full border border-gray-200"
                >
                  <Feather name="x" size={20} color="#666" />
                </TouchableOpacity>
              </View>
              <ScrollView className="p-4 md:p-6">
                <View className="flex-row flex-wrap gap-2 md:gap-3 justify-start">
                  {CATEGORIES.map((cat, index) => {
                    const isSelected = category === cat;
                    return (
                      <TouchableOpacity
                        key={index}
                        onPress={() => {
                          setCategory(cat);
                          setCategoryModalVisible(false);
                        }}
                        className={`px-3 md:px-4 py-2 md:py-2.5 rounded-full border transition-all ${isSelected ? "bg-blue-600 border-blue-600 shadow-md" : "bg-white border-gray-200"}`}
                      >
                        <Text
                          className={`text-xs md:text-sm font-medium ${isSelected ? "text-white" : "text-gray-700"}`}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    </View>
  );
}
