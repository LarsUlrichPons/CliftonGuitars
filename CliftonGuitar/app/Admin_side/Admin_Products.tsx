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
import { supabase } from "../../lib/supabase";
// 1. IMPORT SIDEBAR
import AdminSidebar from "../../components/AdminSidebar";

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
  let iconColor = "#4ADE80"; // Green for success
  if (type === "error") {
    iconName = "alert-circle";
    iconColor = "#EF4444"; // Red for error
  } else if (type === "confirm") {
    iconName = "log-out-outline";
    iconColor = "#FF9500"; // Orange for confirm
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
  // Breakpoint for switching between Card View and Table View
  const isDesktop = width >= 1024;

  // --- Sidebar State ---
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const showSidebar = isDesktop || isSidebarOpen;
  const [currentUser, setCurrentUser] = useState<any>(null);

  // --- Data State ---
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  // --- Form State ---
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState("0");
  const [description, setDescription] = useState("");
  const [stock, setStock] = useState("0");
  const [image, setImage] = useState<string | null>(null);
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // --- Search State ---
  const [searchQuery, setSearchQuery] = useState("");

  // --- Custom Alert Modal State ---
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

  // --- Fetch User ---
  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);
    };
    fetchUser();
  }, []);

  // --- Data Fetching ---
  const fetchProducts = async () => {
    if (products.length === 0) setLoading(true);

    const { data, error } = await supabase
      .from("products")
      .select(
        `
        *,
        inventory ( stock_quantity )
      `,
      )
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

  // --- Image Handling ---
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

  // --- Form Actions ---
  const openEditModal = (item: Product) => {
    setEditingId(item.product_id);
    setName(item.product_name);
    setCategory(item.category || "");
    setPrice(item.price.toString());
    setDiscount(item.discount_percent?.toString() || "0");
    setDescription(item.description || "");

    const currentStock = item.inventory?.[0]?.stock_quantity || 0;
    setStock(currentStock.toString());

    setImage(item.image_url);
    setBase64Image(null);
    setModalVisible(true);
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
        type: type,
        title: title,
        message: message,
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
      if (base64Image) {
        imageUrl = await uploadImage();
      }

      const productData = {
        product_name: name,
        category,
        price: parseFloat(price),
        discount_percent: parseInt(discount) || 0,
        description,
        image_url: imageUrl,
      };

      let productId = editingId;
      let prevStock = 0;
      let prevPrice = 0;
      let prevDiscount = 0;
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
        if (oldInv) {
          prevStock = oldInv.stock_quantity || 0;
        }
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
              `${name} is now ${newDiscount}% OFF New price: ₱${finalPrice.toLocaleString(
                undefined,
                { maximumFractionDigits: 0 },
              )}`,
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
    if (error) {
      fetchProducts();
    }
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

      {/* RENDER CUSTOM ALERT MODAL */}
      <CustomModal
        visible={alertModalVisible}
        title={alertModalConfig.title}
        message={alertModalConfig.message}
        type={alertModalConfig.type}
        onConfirm={alertModalConfig.onConfirm}
        onCancel={() => setAlertModalVisible(false)}
      />

      {/* 2. INSERT SIDEBAR COMPONENT HERE */}
      <AdminSidebar
        activeTab="products"
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentUser={currentUser}
      />

      {/* ================= MAIN CONTENT ================= */}
      <View className="flex-1 h-full bg-gray-50 flex-col">
        {/* Header Bar */}
        <View className="bg-white px-8 py-4 border-b border-gray-200 flex-row justify-between items-center shadow-sm z-30">
          <View className="flex-row items-center flex-1 mr-4">
            {!isDesktop && (
              <TouchableOpacity
                onPress={() => setIsSidebarOpen(true)}
                className="mr-4"
              >
                <Feather name="menu" size={24} color="#374151" />
              </TouchableOpacity>
            )}
            <Text className="text-2xl font-bold text-gray-900 mr-8">
              Products
            </Text>

            {/* SEARCH BAR (Desktop) */}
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

          <TouchableOpacity
            onPress={() => {
              resetForm();
              setModalVisible(true);
            }}
            className="flex-row items-center bg-blue-600 hover:bg-blue-700 px-5 py-2.5 rounded-lg shadow-sm transition-all"
          >
            <Feather name="plus" size={18} color="#FFF" />
            <Text className="text-white font-bold ml-2">Add Product</Text>
          </TouchableOpacity>
        </View>

        {/* Mobile Search Bar */}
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

        {/* === PRODUCT LIST === */}
        <ScrollView
          className="flex-1 p-6"
          contentContainerStyle={{ paddingBottom: 50 }}
        >
          {/* TABLE HEADER (Only visible on Desktop) */}
          {isDesktop && products.length > 0 && (
            <View className="flex-row px-6 py-3 mb-2 bg-gray-200 rounded-t-lg border-b border-gray-300">
              <Text className="w-20 font-bold text-gray-600 text-xs uppercase">
                Image
              </Text>
              <Text className="flex-1 font-bold text-gray-600 text-xs uppercase">
                Product Name
              </Text>
              <Text className="w-32 font-bold text-gray-600 text-xs uppercase">
                Price
              </Text>
              <Text className="w-24 font-bold text-gray-600 text-xs uppercase text-center">
                Stock
              </Text>
              <Text className="w-24 font-bold text-gray-600 text-xs uppercase text-center">
                Status
              </Text>
              <Text className="w-24 font-bold text-gray-600 text-xs uppercase text-center">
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
            filteredProducts.map((item) => (
              <View
                key={item.product_id}
                className={`bg-white rounded-lg mb-2 border transition-all hover:shadow-md 
                      ${
                        isDesktop
                          ? "flex-row items-center px-6 py-4" // Desktop: Row Layout
                          : "p-4 flex-col items-start" // Mobile: Card Layout
                      }
                      ${
                        item.is_active
                          ? "border-gray-200"
                          : "border-red-200 bg-red-50/50"
                      }
                  `}
              >
                {/* 1. IMAGE */}
                <View
                  className={`${
                    isDesktop ? "w-20 mr-4" : "w-full items-center mb-4"
                  }`}
                >
                  <Image
                    source={{
                      uri: item.image_url || "https://via.placeholder.com/100",
                    }}
                    className="w-12 h-12 rounded-md bg-gray-100 border border-gray-200"
                    resizeMode="cover"
                  />
                </View>

                {/* 2. NAME & CATEGORY */}
                <View
                  className={`${isDesktop ? "flex-1 mr-4" : "w-full mb-2"}`}
                >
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

                {/* 3. PRICE */}
                <View
                  className={`${
                    isDesktop
                      ? "w-32"
                      : "w-full flex-row justify-between mb-2 border-t border-gray-50 pt-2"
                  }`}
                >
                  {!isDesktop && (
                    <Text className="text-gray-500 text-xs">Price:</Text>
                  )}
                  {(item.discount_percent || 0) > 0 ? (
                    <View>
                      <Text className="text-gray-400 text-xs line-through">
                        ₱{item.price.toLocaleString()}
                      </Text>
                      <Text className="text-red-600 font-bold text-sm">
                        ₱
                        {(
                          item.price *
                          (1 - (item.discount_percent || 0) / 100)
                        ).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                        })}
                      </Text>
                    </View>
                  ) : (
                    <Text className="text-gray-900 font-bold text-sm">
                      ₱{item.price.toLocaleString()}
                    </Text>
                  )}
                </View>

                {/* 4. STOCK */}
                <View
                  className={`${
                    isDesktop
                      ? "w-24 items-center"
                      : "w-full flex-row justify-between mb-2"
                  }`}
                >
                  {!isDesktop && (
                    <Text className="text-gray-500 text-xs">Stock:</Text>
                  )}
                  <View
                    className={`px-2 py-1 rounded ${
                      (item.inventory?.[0]?.stock_quantity || 0) > 0
                        ? "bg-green-100"
                        : "bg-red-100"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        (item.inventory?.[0]?.stock_quantity || 0) > 0
                          ? "text-green-700"
                          : "text-red-700"
                      }`}
                    >
                      {item.inventory?.[0]?.stock_quantity || 0} Units
                    </Text>
                  </View>
                </View>

                {/* 5. STATUS */}
                <View
                  className={`${
                    isDesktop
                      ? "w-24 items-center"
                      : "w-full flex-row justify-between items-center mb-2"
                  }`}
                >
                  {!isDesktop && (
                    <Text className="text-gray-500 text-xs font-bold">
                      Visibility
                    </Text>
                  )}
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

                {/* 6. ACTIONS */}
                <View
                  className={`${
                    isDesktop ? "w-24 items-center" : "absolute top-4 right-4"
                  }`}
                >
                  <TouchableOpacity
                    onPress={() => openEditModal(item)}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                  >
                    <Feather name="edit-2" size={18} color="#6B7280" />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {/* === MODALS === */}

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
            <View className="flex-1 bg-black/40 justify-center items-center p-4">
              <View
                className={`bg-white rounded-2xl shadow-2xl overflow-hidden ${
                  isDesktop
                    ? "w-[600px] max-h-[90%]"
                    : "w-full max-h-full flex-1"
                }`}
              >
                <View className="px-6 py-4 border-b border-gray-100 flex-row justify-between items-center bg-white">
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
                  className="p-6"
                  showsVerticalScrollIndicator={false}
                >
                  <View className="flex-row gap-6 mb-6">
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

                    <View className="flex-1 gap-3">
                      <View>
                        <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                          Product Name
                        </Text>
                        <TextInput
                          value={name}
                          onChangeText={setName}
                          className="bg-gray-50 border border-gray-200 p-2 rounded-lg text-sm"
                          placeholder="e.g. Cliftunes"
                        />
                      </View>
                      <View>
                        <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                          Category
                        </Text>
                        <TouchableOpacity
                          onPress={() => setCategoryModalVisible(true)}
                          className="bg-gray-50 border border-gray-200 p-2 rounded-lg flex-row justify-between items-center"
                        >
                          <Text
                            className={`text-sm ${
                              category ? "text-gray-900" : "text-gray-400"
                            }`}
                          >
                            {category || "Select"}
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

                  <View className="flex-row gap-4 mb-4">
                    <View className="flex-1">
                      <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                        Price (₱)
                      </Text>
                      <TextInput
                        value={price}
                        onChangeText={setPrice}
                        keyboardType="numeric"
                        className="bg-gray-50 border border-gray-200 p-2.5 rounded-lg text-sm"
                        placeholder="0.00"
                      />
                    </View>

                    <View className="flex-1">
                      <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                        Stock Quantity
                      </Text>
                      <TextInput
                        value={stock}
                        onChangeText={setStock}
                        keyboardType="numeric"
                        className="bg-gray-50 border border-gray-200 p-2.5 rounded-lg text-sm"
                        placeholder="0"
                      />
                    </View>

                    <View className="flex-1">
                      <Text className="text-xs font-bold text-gray-500 mb-1 uppercase">
                        Discount (%)
                      </Text>
                      <TextInput
                        value={discount}
                        onChangeText={setDiscount}
                        keyboardType="numeric"
                        className="bg-gray-50 border border-gray-200 p-2.5 rounded-lg text-sm"
                        placeholder="0"
                      />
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
                      className="bg-gray-50 border border-gray-200 p-3 rounded-lg text-sm h-24"
                      placeholder="Description..."
                      style={{ textAlignVertical: "top" }}
                    />
                  </View>
                </ScrollView>

                <View className="p-4 border-t border-gray-100 bg-gray-50 flex-row justify-end gap-3">
                  <TouchableOpacity
                    onPress={() => setModalVisible(false)}
                    className="px-4 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50"
                  >
                    <Text className="text-gray-700 font-medium">Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveProduct}
                    disabled={uploading}
                    className={`px-6 py-2 rounded-lg shadow-sm ${
                      uploading
                        ? "bg-blue-400"
                        : "bg-blue-600 hover:bg-blue-700"
                    }`}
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
          <View className="flex-1 bg-black/50 justify-center items-center p-4">
            <View className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden max-h-[80%]">
              <View className="p-5 border-b border-gray-100 flex-row justify-between items-center bg-gray-50">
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

              <ScrollView className="p-6">
                <View className="flex-row flex-wrap gap-3 justify-start">
                  {CATEGORIES.map((cat, index) => {
                    const isSelected = category === cat;
                    return (
                      <TouchableOpacity
                        key={index}
                        onPress={() => {
                          setCategory(cat);
                          setCategoryModalVisible(false);
                        }}
                        className={`px-4 py-2.5 rounded-full border transition-all ${
                          isSelected
                            ? "bg-blue-600 border-blue-600 shadow-md"
                            : "bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300"
                        }`}
                      >
                        <Text
                          className={`text-sm font-medium ${
                            isSelected ? "text-white" : "text-gray-700"
                          }`}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <View className="p-4 bg-gray-50 border-t border-gray-100">
                <Text className="text-xs text-gray-400 text-center">
                  Select the category that best fits the product.
                </Text>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </View>
  );
}
