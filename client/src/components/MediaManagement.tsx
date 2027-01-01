import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Edit, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "../hooks/useLanguage";
import { content } from "../data/content";
import { useToast } from "../hooks/use-toast";
import { format } from "date-fns";

interface MediaItem {
  id: number;
  title: string;
  titleEn: string;
  type: "photo" | "video";
  category: string;
  url: string;
  description?: string;
  descriptionEn?: string;
  isVisible: boolean;
  createdAt: string;
}

interface MediaFormData {
  title: string;
  titleEn: string;
  type: "photo" | "video";
  category: string;
  url: string;
  description: string;
  descriptionEn: string;
  isVisible: boolean;
}

export function MediaManagement() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState<MediaFormData>({
    title: "",
    titleEn: "",
    type: "photo",
    category: "general",
    url: "",
    description: "",
    descriptionEn: "",
    isVisible: true,
  });

  const { data: media, isLoading, error } = useQuery<MediaItem[]>({
    queryKey: ["/api/media", selectedCategory],
    queryFn: async () => {
      const url =
        selectedCategory === "all"
          ? "/api/media"
          : `/api/media?category=${selectedCategory}`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
        },
      });
      if (!response.ok) {
        throw new Error("Failed to fetch media");
      }
      return response.json();
    },
  });

  const createMediaMutation = useMutation<MediaItem, Error, MediaFormData>({
    mutationFn: async (newMedia) => {
      const response = await fetch("/api/media", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
        },
        body: JSON.stringify(newMedia),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create media");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/media"],
      });
      toast({ title: t("createSuccess", content.mediaManagement) });
      setIsFormOpen(false);
      resetForm();
    },
    onError: (error) => {
      toast({
        title: t("createError", content.mediaManagement),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateMediaMutation = useMutation<
    MediaItem,
    Error,
    { id: number; data: Partial<MediaFormData> }
  >({
    mutationFn: async ({ id, data }) => {
      const response = await fetch(`/api/media/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
        },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update media");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/media"],
      });
      toast({ title: t("updateSuccess", content.mediaManagement) });
      setIsFormOpen(false);
      resetForm();
    },
    onError: (error) => {
      toast({
        title: t("updateError", content.mediaManagement),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteMediaMutation = useMutation<void, Error, number>({
    mutationFn: async (id) => {
      const response = await fetch(`/api/media/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
        },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete media");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/media"],
      });
      toast({ title: t("deleteSuccess", content.mediaManagement) });
    },
    onError: (error) => {
      toast({
        title: t("deleteError", content.mediaManagement),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value, type } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]:
        type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/gif",
      "image/webp",
      "video/mp4",
      "video/webm",
      "video/quicktime",
    ];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: t("invalidFileType", content.mediaManagement),
        description: t("allowedFileTypes", content.mediaManagement),
        variant: "destructive",
      });
      return;
    }

    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      toast({
        title: t("fileTooLarge", content.mediaManagement),
        description: t("maxFileSize", content.mediaManagement),
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);

    const uploadFormData = new FormData();
    uploadFormData.append("file", file);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
          // Do NOT set Content-Type header for FormData, browser sets it correctly
        },
        body: uploadFormData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to upload file");
      }

      const result = await response.json();
      setFormData((prevData) => ({
        ...prevData,
        url: result.url,
        type: file.type.startsWith("image/") ? "photo" : "video", // Set type based on uploaded file
      }));
      toast({
        title: t("uploadSuccess", content.mediaManagement),
        description: file.name,
      });
    } catch (error: any) {
      console.error("Upload error:", error);
      toast({
        title: t("uploadError", content.mediaManagement),
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
        if (fileInputRef.current) {
        fileInputRef.current.value = ""; // Clear the file input
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dataToSubmit = { ...formData };
    // Ensure description and descriptionEn are not undefined if API expects string
    if (dataToSubmit.description === undefined) dataToSubmit.description = "";
    if (dataToSubmit.descriptionEn === undefined)
      dataToSubmit.descriptionEn = "";

    if (selectedMedia) {
      updateMediaMutation.mutate({ id: selectedMedia.id, data: dataToSubmit });
    } else {
      createMediaMutation.mutate(dataToSubmit);
    }
  };

  const openForm = (mediaItem?: MediaItem) => {
    if (mediaItem) {
      setSelectedMedia(mediaItem);
      setFormData({
        title: mediaItem.title,
        titleEn: mediaItem.titleEn,
        type: mediaItem.type,
        category: mediaItem.category,
        url: mediaItem.url,
        description: mediaItem.description || "",
        descriptionEn: mediaItem.descriptionEn || "",
        isVisible: mediaItem.isVisible,
      });
    } else {
      setSelectedMedia(null);
      resetForm();
    }
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setSelectedMedia(null);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      title: "",
      titleEn: "",
      type: "photo",
      category: "general",
      url: "",
      description: "",
      descriptionEn: "",
      isVisible: true,
    });
  };

  const handleDelete = (id: number) => {
    if (window.confirm(t("confirmDelete", content.mediaManagement))) {
      deleteMediaMutation.mutate(id);
    }
  };

  const handleCategoryChange = (category: string) => {
    setSelectedCategory(category);
  };

  return (
    <div className="container mx-auto p-4">
      <h2 className="text-2xl font-bold mb-4">{t("title", content.mediaManagement)}</h2>
      <button
        onClick={() => openForm()}
        className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded mb-4"
      >
        <Plus className="inline-block mr-2" size={18} />
        {t("addMedia", content.mediaManagement)}
      </button>

      {/* Category Filter */}
      <div className="mb-4">
        <label
          htmlFor="category-filter"
          className="block text-sm font-medium text-gray-700"
        >
          {t("filterByCategory", content.mediaManagement)}:
        </label>
        <select
          id="category-filter"
          value={selectedCategory}
          onChange={(e) => handleCategoryChange(e.target.value)}
          className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
        >
          <option value="all">{t("allCategories", content.mediaManagement)}</option>
          <option value="robot">{t("category.robot", content.mediaManagement)}</option>
          <option value="team">{t("category.team", content.mediaManagement)}</option>
          <option value="event">{t("category.event", content.mediaManagement)}</option>
          <option value="award">{t("category.award", content.mediaManagement)}</option>
        </select>
      </div>

      {isLoading ? (
        <p>{t("loading", content.mediaManagement)}...</p>
      ) : error ? (
        <p className="text-red-600">{t("loadError", content.mediaManagement)}</p>
      ) : media?.length === 0 ? (
        <p className="text-gray-500">{t("empty", content.mediaManagement)}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {media?.map((item) => (
            <div
              key={item.id}
              className="border rounded-lg overflow-hidden shadow-md"
            >
              {item.type === "photo" ? (
                <img
                  src={item.url}
                  alt={item.title}
                  className="w-full h-48 object-cover"
                />
              ) : (
                <video
                  src={item.url}
                  controls
                  className="w-full h-48 object-cover"
                ></video>
              )}
              <div className="p-4">
                <h3 className="text-lg font-semibold mb-1">
                  {item.title} ({item.titleEn})
                </h3>
                <p className="text-sm text-gray-600 mb-2">
                  {t("categoryLabel", content.mediaManagement)}: {t(`category.${item.category}`, content.mediaManagement)}
                </p>
                <p className="text-sm text-gray-600 mb-2">
                  {t("typeLabel", content.mediaManagement)}: {t(`type.${item.type}`, content.mediaManagement)}
                </p>
                <p className="text-sm text-gray-600 mb-2">
                  {t("visibleLabel", content.mediaManagement)}:{" "}
                  {item.isVisible ? t("yes", content.mediaManagement) : t("no", content.mediaManagement)}
                </p>
                {item.description && (
                  <p className="text-sm text-gray-700 mb-2">
                    {item.description}
                  </p>
                )}
                {item.descriptionEn && (
                  <p className="text-sm text-gray-700 mb-2">
                    {item.descriptionEn}
                  </p>
                )}
                <p className="text-xs text-gray-500">
                  {t("createdAtLabel", content.mediaManagement)}:{" "}
                  {format(new Date(item.createdAt), "yyyy-MM-dd HH:mm")}
                </p>
                <div className="mt-4 flex justify-end space-x-2">
                  <button
                    onClick={() => openForm(item)}
                    className="text-blue-600 hover:text-blue-900"
                    title={t("edit", content.mediaManagement)}
                  >
                    <Edit size={20} />
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="text-red-600 hover:text-red-900"
                    title={t("delete", content.mediaManagement)}
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal for Add/Edit Media */}
      {isFormOpen && (
        <div
          className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50"
          onClick={closeForm}
        >
          <div
            className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold mb-4">
              {selectedMedia
                ? t("editMedia", content.mediaManagement)
                : t("addMedia", content.mediaManagement)}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label
                  htmlFor="title"
                  className="block text-sm font-medium text-gray-700"
                >
                  {t("titleLabel", content.mediaManagement)}:
                </label>
                <input
                  type="text"
                  id="title"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  required
                />
              </div>
              <div className="mb-4">
                <label
                  htmlFor="titleEn"
                  className="block text-sm font-medium text-gray-700"
                >
                  {t("titleEnLabel", content.mediaManagement)}:
                </label>
                <input
                  type="text"
                  id="titleEn"
                  name="titleEn"
                  value={formData.titleEn}
                  onChange={handleInputChange}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  required
                />
              </div>
              <div className="mb-4">
                <label
                  htmlFor="type"
                  className="block text-sm font-medium text-gray-700"
                >
                  {t("typeLabel", content.mediaManagement)}:
                </label>
                <select
                  id="type"
                  name="type"
                  value={formData.type}
                  onChange={handleInputChange}
                  className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                  required
                >
                  <option value="photo">
                    {t("type.photo", content.mediaManagement)}
                  </option>
                  <option value="video">
                    {t("type.video", content.mediaManagement)}
                  </option>
                </select>
              </div>
              <div className="mb-4">
                <label
                  htmlFor="category"
                  className="block text-sm font-medium text-gray-700"
                >
                  {t("categoryLabel", content.mediaManagement)}:
                </label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                  required
                >
                  <option value="general">
                    {t("category.general", content.mediaManagement)}
                  </option>
                  <option value="robot">
                    {t("category.robot", content.mediaManagement)}
                  </option>
                  <option value="team">
                    {t("category.team", content.mediaManagement)}
                  </option>
                  <option value="event">
                    {t("category.event", content.mediaManagement)}
                  </option>
                  <option value="award">
                    {t("category.award", content.mediaManagement)}
                  </option>
                </select>
              </div>
              <div className="mb-4">
                <label
                  htmlFor="url"
                  className="block text-sm font-medium text-gray-700"
                >
                  {t("urlLabel", content.mediaManagement)}:
                </label>
                <input
                  type="text"
                  id="url"
                  name="url"
                  value={formData.url}
                  onChange={handleInputChange}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder={t("urlPlaceholder", content.mediaManagement)}
                  disabled={isUploading}
                  required={!isUploading}
                />
              </div>
              {/* File Upload Input */}
              <div className="mb-4">
                <label
                  htmlFor="file-upload"
                  className="block text-sm font-medium text-gray-700"
                >
                  {t("uploadFile", content.mediaManagement)}:
                </label>
                <input
                  type="file"
                  id="file-upload"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".jpg,.jpeg,.png,.gif,.webp,.mp4,.webm,.mov"
                  className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  disabled={isUploading}
                />
                {isUploading && (
                  <p className="mt-2 text-sm text-gray-500">
                    {t("uploading", content.mediaManagement)}...
                  </p>
                )}
              </div>
              <div className="mb-4">
                <label
                  htmlFor="description"
                  className="block text-sm font-medium text-gray-700"
                >
                  {t("descriptionLabel", content.mediaManagement)}:
                </label>
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows={3}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                ></textarea>
              </div>
              <div className="mb-4">
                <label
                  htmlFor="descriptionEn"
                  className="block text-sm font-medium text-gray-700"
                >
                  {t("descriptionEnLabel", content.mediaManagement)}:
                </label>
                <textarea
                  id="descriptionEn"
                  name="descriptionEn"
                  value={formData.descriptionEn}
                  onChange={handleInputChange}
                  rows={3}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                ></textarea>
              </div>
              <div className="mb-4 flex items-center">
                <input
                  type="checkbox"
                  id="isVisible"
                  name="isVisible"
                  checked={formData.isVisible}
                  onChange={handleInputChange}
                  className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label
                  htmlFor="isVisible"
                  className="ml-2 block text-sm text-gray-900"
                >
                  {t("isVisibleLabel", content.mediaManagement)}
                </label>
              </div>
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
                >
                  {t("cancel", content.mediaManagement)}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                  disabled={
                    createMediaMutation.isPending ||
                    updateMediaMutation.isPending ||
                    isUploading
                  }
                >
                  {selectedMedia ? t("save", content.mediaManagement) : t("create", content.mediaManagement)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
