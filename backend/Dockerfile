
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
EXPOSE 10000
ENV ASPNETCORE_URLS=http://+:10000

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["BookShelf.Api/BookShelf.Api.csproj", "BookShelf.Api/"]
COPY ["BookShelf.Domain/BookShelf.Domain.csproj", "BookShelf.Domain/"]
COPY ["BookShelf.Infrastructure/BookShelf.Infrastructure.csproj", "BookShelf.Infrastructure/"]

RUN dotnet restore "BookShelf.Api/BookShelf.Api.csproj"

COPY . .
WORKDIR /src/BookShelf.Api

RUN dotnet publish "BookShelf.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "BookShelf.Api.dll"]
